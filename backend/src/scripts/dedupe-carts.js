// Merges duplicate cart lines so the unique indexes in models/Cart.js can be built.
//
// Before those indexes worked, a double tap or two devices could leave the same product+size (or the same prebuilt
// bundle) in a cart twice. MongoDB cannot build a unique index while such duplicates exist (it logs an error at boot
// and carries on without the index). This script folds each duplicate group into its oldest line (quantities added,
// capped at MAX_LINE_QUANTITY) and deletes the rest.
//
//   node src/scripts/dedupe-carts.js            dry run: only prints what it would change
//   node src/scripts/dedupe-carts.js --apply    does it
//
// Then restart the API: it builds any missing index at boot (MONGO_AUTO_INDEX is on unless set to "false").
// Safe to run again; with nothing to merge it changes nothing.

import { pathToFileURL } from "node:url";

import { CartItem } from "../models/Cart.js";
import { MAX_LINE_QUANTITY } from "../utils/validate.js";

// Same grouping as the unique indexes. A custom bundle is not unique, so it is never merged.
const GROUPS = [
  { name: "product, signed-in", match: { type: "product", user: { $type: "objectId" } }, by: { owner: "$user", publicId: "$publicId", size: "$size" } },
  { name: "product, guest", match: { type: "product", guestId: { $type: "string" } }, by: { owner: "$guestId", publicId: "$publicId", size: "$size" } },
  { name: "prebuilt bundle, signed-in", match: { type: "bundle", isCustomBundle: false, user: { $type: "objectId" } }, by: { owner: "$user", bundle: "$bundle.publicId" } },
  { name: "prebuilt bundle, guest", match: { type: "bundle", isCustomBundle: false, guestId: { $type: "string" } }, by: { owner: "$guestId", bundle: "$bundle.publicId" } },
];

/**
 * @param {{ apply?: boolean, log?: (line: string) => void }} options
 * @returns {Promise<{ groups: number, removed: number }>}
 */
export async function dedupeCarts({ apply = false, log = console.log } = {}) {
  let groups = 0;
  let removed = 0;

  for (const group of GROUPS) {
    const duplicates = await CartItem.aggregate([
      { $match: group.match },
      { $sort: { createdAt: 1, _id: 1 } },
      { $group: { _id: group.by, ids: { $push: "$_id" }, quantity: { $sum: "$quantity" } } },
      { $match: { "ids.1": { $exists: true } } },
    ]);

    for (const dup of duplicates) {
      const [keep, ...extra] = dup.ids;
      const quantity = Math.min(dup.quantity, MAX_LINE_QUANTITY);

      groups += 1;
      removed += extra.length;
      log(`${apply ? "merging" : "would merge"} ${dup.ids.length} lines (${group.name}) into one, quantity ${quantity}`);

      if (apply) {
        await CartItem.updateOne({ _id: keep }, { $set: { quantity } });
        await CartItem.deleteMany({ _id: { $in: extra } });
      }
    }
  }

  log(`${apply ? "merged" : "found"} ${groups} duplicate group(s), ${removed} extra line(s) ${apply ? "removed" : "to remove"}`);
  if (!apply && groups) log("run again with --apply to do it");

  return { groups, removed };
}

// Run from the command line (not when a test imports this file).
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await import("../env.js");
  const { connectToDatabase } = await import("../utils/db.js");
  const mongoose = (await import("mongoose")).default;

  try {
    await connectToDatabase();
    await dedupeCarts({ apply: process.argv.includes("--apply") });
  } finally {
    await mongoose.disconnect();
  }
}
