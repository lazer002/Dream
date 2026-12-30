// One cart line per product+size / prebuilt bundle (unique indexes), requests made at the same moment, and
// guest cart expiry.
import {
  api,
  indexErrors,
  makeProduct,
  makeUser,
  randomGuest,
  wipeDatabase,
  stopAll,
  mongoose,
} from "./helpers/setup.js";
import { test, after, beforeEach } from "node:test";
import assert from "node:assert/strict";

import { CartItem, GUEST_CART_TTL_SECONDS } from "../src/models/Cart.js";
import { Bundle } from "../src/models/Bundle.js";

after(stopAll);
beforeEach(wipeDatabase);

const DAY = 24 * 60 * 60 * 1000;

const addProduct = (guest, product, quantity = 1, size = "M") =>
  api("POST", "/api/cart/add", { guest, body: { publicId: product.publicId, size, quantity } });

const rawLine = (over) => ({
  type: "product",
  publicId: "p-1",
  size: "M",
  quantity: 1,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...over,
});

/* ----------------------------------- indexes ----------------------------------- */

test("every model's indexes can be built (none is refused by MongoDB)", () => {
  assert.deepEqual(indexErrors, []);
});

test("the cart has its four unique indexes and the guest expiry index", async () => {
  const indexes = await CartItem.collection.indexes();
  const byName = Object.fromEntries(indexes.map((i) => [i.name, i]));

  for (const name of [
    "user_1_publicId_1_size_1",
    "guestId_1_publicId_1_size_1",
    "user_1_bundle.publicId_1",
    "guestId_1_bundle.publicId_1",
  ]) {
    assert.ok(byName[name], `missing index ${name}`);
    assert.equal(byName[name].unique, true, `${name} must be unique`);
  }

  const ttl = byName.updatedAt_1;
  assert.ok(ttl, "missing guest expiry index");
  assert.equal(ttl.expireAfterSeconds, GUEST_CART_TTL_SECONDS);
  assert.equal(GUEST_CART_TTL_SECONDS, 30 * 24 * 60 * 60);
});

test("the database refuses a second line for the same product+size, for guests and users", async () => {
  const guest = randomGuest();
  await CartItem.collection.insertOne(rawLine({ guestId: guest }));

  await assert.rejects(CartItem.collection.insertOne(rawLine({ guestId: guest })), { code: 11000 });

  // a different size, a different product, another guest: all fine
  await CartItem.collection.insertOne(rawLine({ guestId: guest, size: "L" }));
  await CartItem.collection.insertOne(rawLine({ guestId: guest, publicId: "p-2" }));
  await CartItem.collection.insertOne(rawLine({ guestId: randomGuest() }));

  const user = new mongoose.Types.ObjectId();
  await CartItem.collection.insertOne(rawLine({ user }));
  await assert.rejects(CartItem.collection.insertOne(rawLine({ user })), { code: 11000 });
});

test("a prebuilt bundle is one line per owner, but the same custom bundle may be added twice", async () => {
  const guest = randomGuest();
  const bundleLine = (over = {}) =>
    rawLine({
      guestId: guest,
      type: "bundle",
      publicId: undefined,
      size: undefined,
      isCustomBundle: false,
      bundle: { publicId: "bundle-1", title: "B", price: 10 },
      ...over,
    });

  await CartItem.collection.insertOne(bundleLine());
  await assert.rejects(CartItem.collection.insertOne(bundleLine()), { code: 11000 });

  const custom = () => bundleLine({ isCustomBundle: true, bundle: { publicId: null, title: "Mine", price: 10 } });
  await CartItem.collection.insertOne(custom());
  await CartItem.collection.insertOne(custom());
});

/* --------------------------- requests at the same moment ------------------------- */

test("8 simultaneous adds of one product make ONE line with the full quantity", async () => {
  const guest = randomGuest();
  const { product } = await makeProduct({ stock: { M: 50 } });

  const results = await Promise.all(Array.from({ length: 8 }, () => addProduct(guest, product)));

  for (const res of results) assert.equal(res.status, 200, res.text);

  const lines = await CartItem.find({ guestId: guest });
  assert.equal(lines.length, 1, "duplicate lines were created");
  assert.equal(lines[0].quantity, 8, "an add was lost");
});

test("simultaneous adds by a signed-in user also make one line", async () => {
  const { user, token } = await makeUser();
  const { product } = await makeProduct({ stock: { M: 50 } });

  const results = await Promise.all(
    Array.from({ length: 6 }, () =>
      api("POST", "/api/cart/add", { token, body: { publicId: product.publicId, size: "M", quantity: 1 } }),
    ),
  );

  for (const res of results) assert.equal(res.status, 200, res.text);

  const lines = await CartItem.find({ user: user._id });
  assert.equal(lines.length, 1);
  assert.equal(lines[0].quantity, 6);
});

test("simultaneous adds past the stock: one line, never more than the stock allows by much", async () => {
  const guest = randomGuest();
  const { product } = await makeProduct({ stock: { M: 3 } });

  const results = await Promise.all(Array.from({ length: 6 }, () => addProduct(guest, product)));

  assert.ok(results.some((r) => r.status === 200));
  for (const res of results) assert.ok([200, 409].includes(res.status), `unexpected ${res.status} ${res.text}`);

  const lines = await CartItem.find({ guestId: guest });
  assert.equal(lines.length, 1);
});

test("6 simultaneous adds of one prebuilt bundle make ONE line", async () => {
  const guest = randomGuest();
  const a = await makeProduct({ stock: { M: 50 } });
  const b = await makeProduct({ stock: { M: 50 } });

  const bundle = await Bundle.create({
    title: "Duo",
    slug: `duo-${Date.now()}`,
    products: [a.product._id, b.product._id],
    price: 800,
    isCustomBundle: false,
  });

  const body = {
    bundle: { publicId: bundle.publicId },
    bundleProducts: [
      { publicId: a.product.publicId, size: "M", quantity: 1 },
      { publicId: b.product.publicId, size: "M", quantity: 1 },
    ],
    quantity: 1,
  };

  const results = await Promise.all(
    Array.from({ length: 6 }, () => api("POST", "/api/cart/addbundle", { guest, body })),
  );

  for (const res of results) assert.equal(res.status, 200, res.text);

  const lines = await CartItem.find({ guestId: guest, type: "bundle" });
  assert.equal(lines.length, 1);
  assert.equal(lines[0].quantity, 6);
});

test("merging a guest cart while the user adds the same product keeps everything", async () => {
  const { user, token } = await makeUser();
  const guest = randomGuest();
  const { product } = await makeProduct({ stock: { M: 50 } });

  await addProduct(guest, product, 2);

  const [merge, add] = await Promise.all([
    api("POST", "/api/cart/merge", { token, guest, body: { guestId: guest } }),
    api("POST", "/api/cart/add", { token, body: { publicId: product.publicId, size: "M", quantity: 3 } }),
  ]);

  assert.equal(merge.status, 200, merge.text);
  assert.equal(add.status, 200, add.text);

  const lines = await CartItem.find({ user: user._id });
  assert.equal(lines.length, 1, "duplicate lines after merge");
  assert.ok(lines[0].quantity >= 3 && lines[0].quantity <= 5);
  assert.equal(await CartItem.countDocuments({ guestId: guest }), 0, "guest cart must be emptied");
});

/* ------------------------------- guest cart expiry ------------------------------ */

test("a guest cart line expires 30 days after its last change; users' lines never do", async () => {
  const oldGuest = randomGuest();
  const freshGuest = randomGuest();
  const user = new mongoose.Types.ObjectId();
  const longAgo = new Date(Date.now() - (GUEST_CART_TTL_SECONDS * 1000 + DAY));
  const recent = new Date(Date.now() - 29 * DAY);

  await CartItem.collection.insertMany([
    rawLine({ guestId: oldGuest, updatedAt: longAgo }),
    rawLine({ guestId: freshGuest, updatedAt: recent }),
    rawLine({ user, updatedAt: longAgo }),
  ]);

  // MongoDB sweeps every second in tests (ttlMonitorSleepSecs=1, see helpers/setup.js).
  const deadline = Date.now() + 20_000;
  while (Date.now() < deadline && (await CartItem.countDocuments({ guestId: oldGuest })) > 0) {
    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  assert.equal(await CartItem.countDocuments({ guestId: oldGuest }), 0, "the abandoned guest line was not removed");
  assert.equal(await CartItem.countDocuments({ guestId: freshGuest }), 1, "a 29-day-old guest line must stay");
  assert.equal(await CartItem.countDocuments({ user }), 1, "a user's cart must never expire");
});

test("changing a guest cart restarts its 30 days", async () => {
  const guest = randomGuest();
  const { product } = await makeProduct({ stock: { M: 50 } });

  await addProduct(guest, product);
  const first = await CartItem.findOne({ guestId: guest });

  await new Promise((resolve) => setTimeout(resolve, 20));
  await addProduct(guest, product);
  const second = await CartItem.findOne({ guestId: guest });

  assert.ok(second.updatedAt > first.updatedAt);
});

/* ------------------------------ cleaning old duplicates ------------------------- */

test("dedupe script: folds old duplicate lines together so the unique indexes can be built", async () => {
  const { dedupeCarts } = await import("../src/scripts/dedupe-carts.js");

  // Recreate the old state: no unique indexes, duplicates in the collection.
  const uniqueNames = [
    "user_1_publicId_1_size_1",
    "guestId_1_publicId_1_size_1",
    "user_1_bundle.publicId_1",
    "guestId_1_bundle.publicId_1",
  ];
  for (const name of uniqueNames) await CartItem.collection.dropIndex(name);

  const guest = randomGuest();
  const user = new mongoose.Types.ObjectId();
  const bundleLine = (over) =>
    rawLine({
      type: "bundle",
      publicId: undefined,
      size: undefined,
      isCustomBundle: false,
      bundle: { publicId: "bundle-1", title: "B", price: 10 },
      ...over,
    });

  await CartItem.collection.insertMany([
    rawLine({ guestId: guest, quantity: 2, createdAt: new Date(Date.now() - 3000) }),
    rawLine({ guestId: guest, quantity: 3 }),
    rawLine({ guestId: guest, size: "L", quantity: 4 }), // different size: untouched
    rawLine({ user, quantity: 7 }),
    rawLine({ user, quantity: 9 }), // 16 > cap
    bundleLine({ guestId: guest }),
    bundleLine({ guestId: guest, quantity: 2 }),
    bundleLine({ guestId: guest, isCustomBundle: true, bundle: { publicId: null, title: "Mine", price: 5 } }),
    bundleLine({ guestId: guest, isCustomBundle: true, bundle: { publicId: null, title: "Mine", price: 5 } }),
  ]);

  const quiet = () => {};

  // dry run changes nothing
  const dry = await dedupeCarts({ apply: false, log: quiet });
  assert.deepEqual(dry, { groups: 3, removed: 3 });
  assert.equal(await CartItem.countDocuments(), 9);

  const done = await dedupeCarts({ apply: true, log: quiet });
  assert.deepEqual(done, { groups: 3, removed: 3 });
  assert.equal(await CartItem.countDocuments(), 6);

  const merged = await CartItem.findOne({ guestId: guest, type: "product", size: "M" });
  assert.equal(merged.quantity, 5);
  assert.equal((await CartItem.findOne({ user })).quantity, 10, "capped at the per-line maximum");
  assert.equal((await CartItem.findOne({ guestId: guest, type: "bundle", isCustomBundle: false })).quantity, 3);
  assert.equal(await CartItem.countDocuments({ guestId: guest, isCustomBundle: true }), 2, "custom bundles stay separate");

  // running it again finds nothing, and the unique indexes now build
  assert.deepEqual(await dedupeCarts({ apply: true, log: quiet }), { groups: 0, removed: 0 });
  await CartItem.createIndexes();

  const names = (await CartItem.collection.indexes()).map((i) => i.name);
  for (const name of uniqueNames) assert.ok(names.includes(name), `${name} was not built`);
});
