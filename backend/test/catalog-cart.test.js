import { api, makeProduct, randomGuest, wipeDatabase, stopAll, Product, Inventory, mongoose } from "./helpers/setup.js";
import { test, after, beforeEach } from "node:test";
import assert from "node:assert/strict";

after(stopAll);
beforeEach(wipeDatabase);

const has = (res, id) => JSON.stringify(res.json).includes(id);

/* -------------------------------- hidden products ------------------------------- */

test("hidden (inactive / unpublished) products never appear in lists, search or filter", async () => {
  const live = await makeProduct({ title: "Visible Zebra Tee" });
  const inactive = await makeProduct({ title: "Inactive Zebra Tee", active: false });
  const unpublished = await makeProduct({ title: "Unpublished Zebra Tee", published: false });
  const ids = [live, inactive, unpublished].map((x) => x.product.publicId);

  const list = await api("GET", "/api/products?limit=50");
  assert.ok(has(list, live.product.publicId));
  assert.ok(!has(list, inactive.product.publicId));
  assert.ok(!has(list, unpublished.product.publicId));

  const byIds = await api("GET", `/api/products/by-ids?ids=${ids.join(",")}`);
  assert.equal(byIds.status, 200);
  assert.ok(has(byIds, live.product.publicId));
  assert.ok(!has(byIds, inactive.product.publicId), "by-ids must not reveal inactive products");
  assert.ok(!has(byIds, unpublished.product.publicId));

  const search = await api("GET", "/api/search/products?q=Zebra");
  assert.equal(search.status, 200);
  assert.ok(!has(search, inactive.product.publicId), "search must not reveal inactive products");
  assert.ok(!has(search, unpublished.product.publicId));

  const filter = await api("GET", "/api/search/filter?minPrice=1");
  assert.equal(filter.status, 200);
  assert.ok(has(filter, live.product.publicId));
  assert.ok(!has(filter, inactive.product.publicId), "filter must not reveal inactive products");
  assert.ok(!has(filter, unpublished.product.publicId));
});

test("public product responses leave out cost-like and internal fields", async () => {
  const { product } = await makeProduct();
  const res = await api("GET", `/api/search/filter?minPrice=1`);
  const item = (res.json.products || res.json.items || res.json)[0] || {};
  assert.equal(item.publicId, product.publicId);
  assert.ok(!("costPrice" in item));
});

test("by-ids ignores operator injection and junk", async () => {
  const res = await api("GET", "/api/products/by-ids?ids[$ne]=x");
  assert.ok([200, 400].includes(res.status));
  assert.ok(!has(res, "costPrice"));
});

/* ------------------------------------- cart ------------------------------------ */

test("guest cart: add, list, change quantity limits", async () => {
  const guest = randomGuest();
  const { product } = await makeProduct({ stock: { M: 3 } });

  const add = await api("POST", "/api/cart/add", { guest, body: { publicId: product.publicId, size: "M", quantity: 2 } });
  assert.equal(add.status, 200, add.text);

  const cart = await api("GET", "/api/cart", { guest });
  assert.equal(cart.status, 200);
  assert.equal(cart.json.items.length, 1);

  for (const quantity of [0, -1, 1.5, "abc", 11, 1e9]) {
    const res = await api("POST", "/api/cart/add", { guest, body: { publicId: product.publicId, size: "M", quantity } });
    assert.equal(res.status, 400, `quantity ${quantity}`);
  }
});

test("cart refuses unknown products, unknown sizes and more than the stock", async () => {
  const guest = randomGuest();
  const { product } = await makeProduct({ stock: { M: 2 } });

  assert.equal((await api("POST", "/api/cart/add", { guest, body: { publicId: "does-not-exist", size: "M", quantity: 1 } })).status, 404);
  assert.equal((await api("POST", "/api/cart/add", { guest, body: { size: "M", quantity: 1 } })).status, 400);

  const wrongSize = await api("POST", "/api/cart/add", { guest, body: { publicId: product.publicId, size: "XXL", quantity: 1 } });
  assert.ok([400, 409].includes(wrongSize.status), `unknown size -> ${wrongSize.status}`);

  const tooMany = await api("POST", "/api/cart/add", { guest, body: { publicId: product.publicId, size: "M", quantity: 5 } });
  assert.equal(tooMany.status, 409);
});

test("cart without any identity is refused / empty", async () => {
  const { product } = await makeProduct();
  const add = await api("POST", "/api/cart/add", { body: { publicId: product.publicId, size: "M", quantity: 1 } });
  assert.equal(add.status, 400);

  const list = await api("GET", "/api/cart");
  assert.deepEqual(list.json.items, []);
});

test("one guest can never see or change another guest's cart", async () => {
  const alice = randomGuest();
  const bob = randomGuest();
  const { product } = await makeProduct({ stock: { M: 5 } });

  await api("POST", "/api/cart/add", { guest: alice, body: { publicId: product.publicId, size: "M", quantity: 1 } });

  const bobsCart = await api("GET", "/api/cart", { guest: bob });
  assert.deepEqual(bobsCart.json.items, []);

  const aliceCart = await api("GET", "/api/cart", { guest: alice });
  assert.equal(aliceCart.json.items.length, 1);
});

test("a cart holds at most 50 lines", async () => {
  const guest = randomGuest();
  const { CartItem } = await import("../src/models/Cart.js");

  // fill 50 lines straight in the database, then try to add one more through the API
  const rows = Array.from({ length: 50 }, (_, i) => ({
    guestId: guest,
    type: "product",
    publicId: `filler-${i}`,
    size: "M",
    quantity: 1,
    title: "filler",
    price: 1,
  }));
  await CartItem.collection.insertMany(rows.map((r) => ({ ...r, createdAt: new Date(), updatedAt: new Date() })));

  const { product } = await makeProduct({ stock: { M: 5 } });
  const res = await api("POST", "/api/cart/add", { guest, body: { publicId: product.publicId, size: "M", quantity: 1 } });

  assert.notEqual(res.status, 200, "the 51st line must be refused");
  assert.equal(await CartItem.countDocuments({ guestId: guest }), 50);
});

test("the cart tells clients what cash on delivery adds, and the order charges exactly that", async () => {
  const { product } = await makeProduct({ price: 500, stock: { M: 5 } });
  const guest = randomGuest();
  const before = process.env.COD_FEE;

  try {
    delete process.env.COD_FEE;
    assert.equal((await api("GET", "/api/cart", { guest })).json.codFee, 0, "free unless COD_FEE is set");

    process.env.COD_FEE = "50";
    const cart = await api("GET", "/api/cart", { guest });
    assert.equal(cart.status, 200);
    assert.equal(cart.json.codFee, 50);

    const { orderBody } = await import("./helpers/setup.js");
    const order = await api("POST", "/api/orders/create", { guest, body: orderBody(product, { contactEmail: "fee@example.com" }) });
    assert.equal(order.status, 200, order.text);

    const { Order } = await import("./helpers/setup.js");
    const saved = await Order.findById(order.json.orderId).lean();
    assert.equal(saved.total, 550, "500 + the 50 that the cart announced");

    process.env.COD_FEE = "abc";
    assert.equal((await api("GET", "/api/cart", { guest })).json.codFee, 0, "a broken setting never turns into NaN");
  } finally {
    if (before === undefined) delete process.env.COD_FEE;
    else process.env.COD_FEE = before;
  }
});
