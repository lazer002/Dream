import {
  api, makeProduct, makeUser, orderBody, randomGuest, wipeDatabase, stopAll, Order, Inventory,
} from "./helpers/setup.js";
import { test, after, beforeEach } from "node:test";
import assert from "node:assert/strict";

after(stopAll);
beforeEach(wipeDatabase);

const stockOf = async (product, size = "M") => (await Inventory.findOne({ product: product._id })).stock.get(size);

const customBundle = (parts, over = {}) => ({
  customBundle: true,
  quantity: 1,
  title: "My bundle",
  price: 1,
  bundleProducts: parts.map((p) => ({ productId: p.publicId, variant: "M", price: 1 })),
  ...over,
});

/* ----------------------------- custom bundle pricing ----------------------------- */

test("custom bundle: price is the database sum minus 10%, whatever the client says", async () => {
  const a = await makeProduct({ price: 1000, stock: { M: 5 } });
  const b = await makeProduct({ price: 500, stock: { M: 5 } });

  const res = await api("POST", "/api/orders/create", {
    guest: randomGuest(),
    body: orderBody(a.product, { items: [customBundle([a.product, b.product])] }),
  });

  assert.equal(res.status, 200, res.text);
  const order = await Order.findById(res.json.orderId);
  assert.equal(order.items[0].price, 1350, "(1000 + 500) - 10%");
  assert.equal(order.items[0].customBundle, true);
  assert.equal(await stockOf(a.product), 4);
  assert.equal(await stockOf(b.product), 4);
});

test("custom bundle rules: 2-6 different, visible, in-stock products", async () => {
  const a = await makeProduct({ stock: { M: 5 } });
  const b = await makeProduct({ stock: { M: 5 } });
  const hidden = await makeProduct({ stock: { M: 5 }, active: false });
  const empty = await makeProduct({ stock: { M: 0 } });
  const guest = randomGuest();

  const cases = [
    ["one product", [a.product]],
    ["duplicate product", [a.product, a.product]],
    ["hidden product", [a.product, hidden.product]],
    ["out of stock product", [a.product, empty.product]],
    ["seven products", Array.from({ length: 7 }, () => a.product)],
    ["unknown product", [a.product, { publicId: "ghost" }]],
  ];

  for (const [name, parts] of cases) {
    const res = await api("POST", "/api/orders/create", { guest, body: orderBody(a.product, { items: [customBundle(parts)] }) });
    assert.ok(res.status >= 400 && res.status < 500, `${name} -> ${res.status}`);
  }

  assert.equal(await Order.countDocuments(), 0);
  assert.equal(await stockOf(a.product), 5);
  assert.equal(await stockOf(b.product), 5);
});

test("an unknown bundle id is refused", async () => {
  const { product } = await makeProduct();
  const res = await api("POST", "/api/orders/create", {
    guest: randomGuest(),
    body: orderBody(product, { items: [{ bundleId: "no-such-bundle", quantity: 1 }] }),
  });
  assert.equal(res.status, 400);
});

/* -------------------------------- guest -> account -------------------------------- */

test("merge-orders moves the placing guest's orders to the logged-in account", async () => {
  const { product } = await makeProduct({ stock: { M: 5 } });
  const guest = randomGuest();
  await api("POST", "/api/orders/create", { guest, body: orderBody(product) });

  const { user, token } = await makeUser();
  assert.equal((await api("POST", "/api/orders/merge-orders", { guest })).status, 401, "must be logged in");

  const merged = await api("POST", "/api/orders/merge-orders", { token, guest });
  assert.equal(merged.status, 200);
  assert.equal(merged.json.merged, 1);

  const order = await Order.findOne();
  assert.equal(String(order.userId), String(user._id));
  assert.equal(order.guestId, undefined);

  const mine = await api("GET", "/api/orders/mine", { token });
  assert.equal(mine.json.orders.length, 1);
  assert.equal((await api("GET", "/api/orders/mine", { guest })).json.orders.length, 0);
});

/* ------------------------------------ wishlist ------------------------------------ */

test("wishlist: add, list, remove; each guest sees only their own", async () => {
  const { product } = await makeProduct();
  const alice = randomGuest();
  const bob = randomGuest();

  const add = await api("POST", "/api/wishlist/wishadd", { guest: alice, body: { productId: product.publicId } });
  assert.ok(add.status < 300, add.text);

  const aliceList = await api("GET", "/api/wishlist", { guest: alice });
  assert.equal(aliceList.status, 200);
  assert.ok(JSON.stringify(aliceList.json).includes(product.publicId));

  const bobList = await api("GET", "/api/wishlist", { guest: bob });
  assert.ok(!JSON.stringify(bobList.json).includes(product.publicId), "bob must not see alice's wishlist");

  const bobRemove = await api("POST", "/api/wishlist/wishremove", { guest: bob, body: { productId: product.publicId } });
  assert.ok(bobRemove.status < 500);
  assert.ok(JSON.stringify((await api("GET", "/api/wishlist", { guest: alice })).json).includes(product.publicId), "still there");

  const remove = await api("POST", "/api/wishlist/wishremove", { guest: alice, body: { productId: product.publicId } });
  assert.ok(remove.status < 300, remove.text);
  assert.ok(!JSON.stringify((await api("GET", "/api/wishlist", { guest: alice })).json).includes(product.publicId));
});

test("wishlist needs an identity and a product id", async () => {
  const { product } = await makeProduct();
  assert.equal((await api("POST", "/api/wishlist/wishadd", { body: { productId: product.publicId } })).status, 400);
  assert.equal((await api("POST", "/api/wishlist/wishadd", { guest: randomGuest(), body: {} })).status, 400);
});

/* --------------------------------- notifications --------------------------------- */

test("notifications can't be read, marked or deleted without an identity, and strangers get nothing", async () => {
  const fakeId = "507f1f77bcf86cd799439011";

  assert.ok([401, 404].includes((await api("GET", `/api/notifications/detail/${fakeId}`)).status));
  assert.ok([401, 404].includes((await api("PATCH", `/api/notifications/${fakeId}/read`)).status));
  assert.ok([401, 404].includes((await api("DELETE", `/api/notifications/${fakeId}`)).status));

  const mine = await api("GET", "/api/notifications", { guest: randomGuest() });
  assert.ok(mine.status < 500);
});
