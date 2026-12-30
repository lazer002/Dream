// utils/readPreference.js
//
// Read replica switch. Atlas (or any MongoDB replica set) already keeps secondary copies of the data; this lets
// safe, read-only queries use them so the primary only handles writes.
//
//   MONGO_READ_PREFERENCE=primary             (default: exactly the old behaviour)
//   MONGO_READ_PREFERENCE=secondaryPreferred  (read from a secondary, fall back to the primary if none is up)
//
// Use ONLY for reads that can be a moment behind: the public catalog (products, categories, bundles) and the admin
// dashboard. Never for carts, orders, payments, stock checks at checkout, or anything read right after a write.

const ALLOWED = ["primary", "primaryPreferred", "secondary", "secondaryPreferred", "nearest"];

const configured = process.env.MONGO_READ_PREFERENCE || "primary";

export const READ_PREF = ALLOWED.includes(configured) ? configured : "primary";
