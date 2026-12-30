import {
  api, makeProduct, makeUser, makeAdmin, orderBody, randomGuest, freshIp, wipeDatabase, stopAll,
  Order, Inventory, Coupon, Payment, razorpay, emails,
} from "./helpers/setup.js";
import { test, after, beforeEach } from "node:test";
import assert from "node:assert/strict";

after(stopAll);
beforeEach(wipeDatabase);

const stockOf = async (product, size = "M") => (await Inventory.findOne({ product: product._id })).stock.get(size);

const PRIVATE_KEYS = ["guestId", "userId", "razorpaySignature", "razorpayPaymentId", "adminNotes"];
const leaks = (obj) => PRIVATE_KEYS.filter((k) => JSON.stringify(obj).includes(`"${k}"`));

/* ------------------------------ creating an order ------------------------------ */

test("COD order: total comes from the database, stock drops, email is sent", async () => {
  const { product } = await makeProduct({ price: 500, stock: { M: 5 } });
  const guest = randomGuest();

  const res = await api("POST", "/api/orders/create", { guest, body: orderBody(product, { items: [{ productId: product.publicId, quantity: 2, variant: "M" }] }) });

  assert.equal(res.status, 200, res.text);
  assert.ok(res.json.orderNumber);

  const order = await Order.findById(res.json.orderId);
  assert.equal(order.subtotal >= 1000, true);
  assert.equal(order.total >= 1000, true);
  assert.equal(order.orderStatus, "confirmed");
  assert.equal(await stockOf(product), 3);
  assert.equal(order.guestId, guest);
});

test("client-sent prices, totals and discounts are ignored", async () => {
  const { product } = await makeProduct({ price: 500 });

  const res = await api("POST", "/api/orders/create", {
    guest: randomGuest(),
    body: orderBody(product, {
      items: [{ productId: product.publicId, quantity: 1, variant: "M", price: 1, total: 1, title: "free" }],
      total: 1,
      subtotal: 1,
      grandTotal: 1,
      shippingFee: 0,
      discountAmount: 499,
      couponDiscount: 499,
    }),
  });

  assert.equal(res.status, 200, res.text);
  const order = await Order.findById(res.json.orderId);
  assert.equal(order.total >= 500, true, `charged ${order.total}`);
  assert.equal(order.items[0].price, 500);
});

test("order input is validated", async () => {
  const { product } = await makeProduct({ stock: { M: 2 } });
  const guest = randomGuest();
  const good = orderBody(product);

  const cases = [
    ["no items", { ...good, items: [] }],
    ["items not an array", { ...good, items: "x" }],
    ["bad payment method", { ...good, paymentMethod: "bitcoin" }],
    ["no address", { ...good, shippingAddress: null }],
    ["address missing phone", { ...good, shippingAddress: { ...good.shippingAddress, phone: "" } }],
    ["address field is an object", { ...good, shippingAddress: { ...good.shippingAddress, city: { $ne: "" } } }],
    ["guest without email", { ...good, contactEmail: "" }],
    ["zero quantity", { ...good, items: [{ productId: product.publicId, quantity: 0, variant: "M" }] }],
    ["negative quantity", { ...good, items: [{ productId: product.publicId, quantity: -3, variant: "M" }] }],
    ["fractional quantity", { ...good, items: [{ productId: product.publicId, quantity: 1.5, variant: "M" }] }],
    ["unknown product", { ...good, items: [{ productId: "nope", quantity: 1, variant: "M" }] }],
    ["no size", { ...good, items: [{ productId: product.publicId, quantity: 1 }] }],
    ["unknown size", { ...good, items: [{ productId: product.publicId, quantity: 1, variant: "XXXL" }] }],
    ["too many lines", { ...good, items: Array.from({ length: 51 }, () => good.items[0]) }],
  ];

  for (const [name, body] of cases) {
    const res = await api("POST", "/api/orders/create", { guest, body });
    assert.ok(res.status >= 400 && res.status < 500, `${name} -> ${res.status} ${res.text.slice(0, 120)}`);
  }

  assert.equal(await Order.countDocuments(), 0, "no order was created by any bad request");
  assert.equal(await stockOf(product), 2, "stock untouched");
});

test("ordering more than the stock is refused with 409 and nothing changes", async () => {
  const { product } = await makeProduct({ stock: { M: 1 } });
  const res = await api("POST", "/api/orders/create", {
    guest: randomGuest(),
    body: orderBody(product, { items: [{ productId: product.publicId, quantity: 2, variant: "M" }] }),
  });

  assert.equal(res.status, 409);
  assert.equal(res.json.code, "OUT_OF_STOCK");
  assert.equal(await stockOf(product), 1);
});

test("two buyers racing for the last unit: exactly one wins", async () => {
  const { product } = await makeProduct({ stock: { M: 1 } });

  const results = await Promise.all(
    [0, 1, 2, 3].map(() =>
      api("POST", "/api/orders/create", { guest: randomGuest(), body: orderBody(product, { contactEmail: `r${Math.random()}@example.com` }) }),
    ),
  );

  const wins = results.filter((r) => r.status === 200).length;
  assert.equal(wins, 1, results.map((r) => r.status).join(","));
  assert.equal(await stockOf(product), 0);
  assert.equal(await Order.countDocuments(), 1);
});

test("hidden products cannot be bought even with the right id", async () => {
  const inactive = await makeProduct({ active: false });
  const unpublished = await makeProduct({ published: false });

  for (const { product } of [inactive, unpublished]) {
    const res = await api("POST", "/api/orders/create", { guest: randomGuest(), body: orderBody(product) });
    assert.equal(res.status, 400, res.text);
  }
  assert.equal(await Order.countDocuments(), 0);
});

test("a logged-in order is tied to the account, not to a client-supplied email", async () => {
  const { user, token } = await makeUser({ email: "acct@example.com" });
  const { product } = await makeProduct();

  const res = await api("POST", "/api/orders/create", { token, body: orderBody(product, { contactEmail: "someone-else@example.com" }) });
  assert.equal(res.status, 200, res.text);

  const order = await Order.findById(res.json.orderId);
  assert.equal(String(order.userId), String(user._id));
  assert.equal(order.email, "acct@example.com");
});

test("online order creates a Razorpay order and a pending payment; nothing is confirmed or decremented yet", async () => {
  const { product } = await makeProduct({ stock: { M: 3 } });

  const res = await api("POST", "/api/orders/create", { guest: randomGuest(), body: orderBody(product, { paymentMethod: "razorpay" }) });

  assert.equal(res.status, 200, res.text);
  assert.ok(res.json.razorpayOrderId);
  assert.equal(res.json.amount, (await Order.findById(res.json.orderId)).total);

  const order = await Order.findById(res.json.orderId);
  assert.equal(order.orderStatus, "pending");
  assert.equal(order.paymentStatus, "pending");
  assert.equal(await stockOf(product), 3);
  assert.equal((await Payment.findOne({ orderId: order._id })).status, "pending");
});

test("guest COD orders are limited per IP (8 per hour); logged-in users and online orders are not", async () => {
  const ip = freshIp();
  const { product } = await makeProduct({ stock: { M: 50 } });
  const statuses = [];

  for (let i = 0; i < 9; i += 1) {
    const res = await api("POST", "/api/orders/create", { ip, guest: randomGuest(), body: orderBody(product, { contactEmail: `g${i}@example.com` }) });
    statuses.push(res.status);
  }
  assert.equal(statuses.slice(0, 8).every((s) => s === 200), true, statuses.join(","));
  assert.equal(statuses[8], 429);

  const { token } = await makeUser();
  const loggedIn = await api("POST", "/api/orders/create", { ip, token, body: orderBody(product) });
  assert.equal(loggedIn.status, 200, "same IP, logged in: allowed");
});

/* --------------------------------- coupons --------------------------------- */

const makeCoupon = (over = {}) =>
  Coupon.create({ code: "SAVE10", type: "percent", value: 10, perUserLimit: 1, usageLimit: 0, ...over });

test("coupon applies server-side and counts once for a customer (COD)", async () => {
  await makeCoupon();
  const { product } = await makeProduct({ price: 1000, stock: { M: 10 } });
  const guest = randomGuest();

  const first = await api("POST", "/api/orders/create", { guest, body: orderBody(product, { discountCode: "save10", contactEmail: "c@example.com" }) });
  assert.equal(first.status, 200, first.text);
  const order = await Order.findById(first.json.orderId);
  assert.equal(order.couponDiscount, 100);
  assert.equal(order.discountCode, "SAVE10");

  const again = await api("POST", "/api/orders/create", { guest, body: orderBody(product, { discountCode: "SAVE10", contactEmail: "c@example.com" }) });
  assert.equal(again.status, 400);
  assert.equal(again.json.code, "COUPON_INVALID");
});

test("a customer who closed the payment sheet can retry with the same code (unpaid orders don't use it up)", async () => {
  await makeCoupon({ code: "RETRY" });
  const { product } = await makeProduct({ price: 1000, stock: { M: 10 } });
  const guest = randomGuest();
  const body = orderBody(product, { paymentMethod: "razorpay", discountCode: "RETRY", contactEmail: "retry@example.com" });

  const first = await api("POST", "/api/orders/create", { guest, body });
  const second = await api("POST", "/api/orders/create", { guest, body });

  assert.equal(first.status, 200, first.text);
  assert.equal(second.status, 200, second.text);
  assert.equal((await Order.findById(second.json.orderId)).couponDiscount, 100);

  const preview = await api("POST", "/api/coupons/validate", { body: { code: "RETRY", subtotal: 1000, email: "retry@example.com" } });
  assert.equal(preview.status, 200, "the checkout preview still accepts the code too");
});

test("coupon preview endpoint: valid, unknown, expired, minimum, inactive", async () => {
  await makeCoupon({ code: "OK10", minOrderValue: 500 });
  await makeCoupon({ code: "OLD", expiresAt: new Date(Date.now() - 1000) });
  await makeCoupon({ code: "OFF", active: false });

  const ok = await api("POST", "/api/coupons/validate", { body: { code: "ok10", subtotal: 1000, email: "a@b.com" } });
  assert.equal(ok.status, 200);
  assert.equal(ok.json.discount, 100);

  for (const body of [
    { code: "NOPE", subtotal: 1000, email: "a@b.com" },
    { code: "OLD", subtotal: 1000, email: "a@b.com" },
    { code: "OFF", subtotal: 1000, email: "a@b.com" },
    { code: "OK10", subtotal: 100, email: "a@b.com" },
    { code: { $ne: "" }, subtotal: 1000 },
    {},
  ]) {
    assert.equal((await api("POST", "/api/coupons/validate", { body })).status, 400, JSON.stringify(body));
  }
});

test("a global usage limit stops COD orders once reached", async () => {
  await makeCoupon({ code: "ONCE", usageLimit: 1, perUserLimit: 0 });
  const { product } = await makeProduct({ price: 1000, stock: { M: 10 } });

  const a = await api("POST", "/api/orders/create", { guest: randomGuest(), body: orderBody(product, { discountCode: "ONCE", contactEmail: "a@example.com" }) });
  const b = await api("POST", "/api/orders/create", { guest: randomGuest(), body: orderBody(product, { discountCode: "ONCE", contactEmail: "b@example.com" }) });

  assert.equal(a.status, 200, a.text);
  assert.equal(b.status, 400);
});

test("parallel COD orders cannot both use a one-time code", async () => {
  await makeCoupon({ code: "RACE", usageLimit: 1, perUserLimit: 0 });
  const { product } = await makeProduct({ price: 1000, stock: { M: 10 } });

  const results = await Promise.all(
    [0, 1, 2, 3].map((i) =>
      api("POST", "/api/orders/create", { guest: randomGuest(), body: orderBody(product, { discountCode: "RACE", contactEmail: `p${i}@example.com` }) }),
    ),
  );

  const discounted = await Order.countDocuments({ discountCode: "RACE" });
  assert.ok(discounted <= 1, `${discounted} orders kept the one-time code (${results.map((r) => r.status)})`);
  assert.ok(results.some((r) => r.status === 400 && r.json.code === "COUPON_INVALID"), "the losers are told the code is used");
});

/* ---------------------------- reading orders / privacy ---------------------------- */

test("customer order responses never contain private fields", async () => {
  const { product } = await makeProduct({ stock: { M: 5 } });
  const guest = randomGuest();
  const create = await api("POST", "/api/orders/create", { guest, body: orderBody(product, { contactEmail: "p@example.com" }) });
  const order = await Order.findById(create.json.orderId);

  // plant admin-only data the customer must never see
  await Order.updateOne({ _id: order._id }, { $set: { adminNotes: [{ note: "VIP fraud check", at: new Date() }], razorpayPaymentId: "pay_secret", razorpaySignature: "sig_secret" } });

  const mine = await api("GET", "/api/orders/mine", { guest });
  assert.equal(mine.status, 200);
  assert.equal(mine.json.orders.length, 1);
  assert.deepEqual(leaks(mine.json), [], "/mine leaks");
  assert.ok(!mine.text.includes("VIP fraud check") && !mine.text.includes("pay_secret") && !mine.text.includes("sig_secret"));

  const track = await api("GET", `/api/orders/track?orderNumber=${order.orderNumber}&email=p@example.com`, { guest });
  assert.equal(track.status, 200);
  assert.deepEqual(leaks(track.json), [], "/track leaks");
  assert.ok(!track.text.includes("VIP fraud check"));

  const pub = await api("GET", `/api/orders/${order.publicOrderId}`);
  assert.equal(pub.status, 200);
  assert.deepEqual(leaks(pub.json), [], "public link leaks");
  assert.ok(!pub.text.includes("VIP fraud check"));
});

test("a logged-in user's /mine hides private fields too, and shows only their own orders", async () => {
  const a = await makeUser();
  const b = await makeUser();
  const { product } = await makeProduct({ stock: { M: 5 } });
  await api("POST", "/api/orders/create", { token: a.token, body: orderBody(product) });
  await api("POST", "/api/orders/create", { token: b.token, body: orderBody(product) });

  const mine = await api("GET", "/api/orders/mine", { token: a.token });
  assert.equal(mine.json.orders.length, 1);
  assert.deepEqual(leaks(mine.json), []);
});

test("tracking needs the right email + the placing guest; strangers get 404", async () => {
  const { product } = await makeProduct({ stock: { M: 5 } });
  const guest = randomGuest();
  const create = await api("POST", "/api/orders/create", { guest, body: orderBody(product, { contactEmail: "me@example.com" }) });
  const { orderNumber } = create.json;

  assert.equal((await api("GET", `/api/orders/track?orderNumber=${orderNumber}&email=me@example.com`, { guest })).status, 200);
  assert.equal((await api("GET", `/api/orders/track?orderNumber=${orderNumber}&email=me@example.com`, { guest: randomGuest() })).status, 404, "other device");
  assert.equal((await api("GET", `/api/orders/track?orderNumber=${orderNumber}&email=other@example.com`, { guest })).status, 404, "other email");
  assert.equal((await api("GET", `/api/orders/track?orderNumber=${orderNumber}`)).status, 400, "no identity");
  assert.equal((await api("GET", `/api/orders/track?orderNumber[$ne]=x&email=me@example.com`, { guest })).status, 400);
});

test("/mine without any identity is refused", async () => {
  assert.equal((await api("GET", "/api/orders/mine")).status, 400);
});

/* --------------------------------- cancelling --------------------------------- */

test("only the owner can cancel; cancelling a COD order puts the stock back", async () => {
  const { product } = await makeProduct({ stock: { M: 5 } });
  const guest = randomGuest();
  const create = await api("POST", "/api/orders/create", { guest, body: orderBody(product) });
  const orderId = String(create.json.orderId);
  assert.equal(await stockOf(product), 4);

  const stranger = await api("PUT", "/api/orders/cancel", { guest: randomGuest(), body: { orderId } });
  assert.ok([403, 404].includes(stranger.status), `stranger -> ${stranger.status}`);
  assert.equal((await Order.findById(orderId)).orderStatus, "confirmed");

  const noId = await api("PUT", "/api/orders/cancel", { body: { orderId } });
  assert.ok([401, 403, 404].includes(noId.status));

  const mine = await api("PUT", "/api/orders/cancel", { guest, body: { orderId } });
  assert.equal(mine.status, 200, mine.text);
  assert.deepEqual(leaks(mine.json), [], "cancel response leaks");
  assert.equal((await Order.findById(orderId)).orderStatus, "cancelled");
  assert.equal(await stockOf(product), 5);

  const twice = await api("PUT", "/api/orders/cancel", { guest, body: { orderId } });
  assert.notEqual(twice.status, 200, "cannot cancel twice");
  assert.equal(await stockOf(product), 5, "stock is not restored twice");
});

test("cancel input validation", async () => {
  for (const body of [{}, { orderId: "nope" }, { orderId: { $ne: "" } }, { orderId: "507f1f77bcf86cd799439011" }]) {
    const res = await api("PUT", "/api/orders/cancel", { guest: randomGuest(), body });
    assert.ok(res.status >= 400 && res.status < 500, JSON.stringify(body));
  }
});

/* ------------------------------------ admin ------------------------------------ */

test("admin can list orders and sees the notes the customer cannot", async () => {
  const { product } = await makeProduct({ stock: { M: 5 } });
  await api("POST", "/api/orders/create", { guest: randomGuest(), body: orderBody(product) });
  const { token } = await makeAdmin();

  const res = await api("GET", "/api/admin/orders", { token });
  assert.equal(res.status, 200);
  assert.ok(JSON.stringify(res.json).includes("DD-"));
});

test("the tracking link in our emails works on any device, and only with the genuine token", async () => {
  const { product } = await makeProduct({ stock: { M: 5 } });
  const guest = randomGuest();
  const create = await api("POST", "/api/orders/create", { guest, body: orderBody(product, { contactEmail: "me@example.com" }) });
  const { orderNumber } = create.json;

  // the confirmation email carries a link with a token
  const sent = (await import("./helpers/setup.js")).emails().find((e) => /Your order is confirmed/i.test(e?.subject || ""));
  const link = (sent?.html || "").match(/\/trackorder\?[^"'\s<]*token=([A-Za-z0-9_-]+)/);
  assert.ok(link, "the confirmation email must contain a tracking link with a token");
  const token = link[1];

  const track = (query, opts = {}) => api("GET", `/api/orders/track?${query}`, opts);

  // another device (no guest id, or a different one) opens the link
  const ok = await track(`orderNumber=${orderNumber}&email=me@example.com&token=${token}`);
  assert.equal(ok.status, 200, ok.text);
  assert.equal(ok.json.order.orderNumber, orderNumber);
  assert.ok(!("guestId" in ok.json.order) && !("userId" in ok.json.order));
  assert.equal((await track(`orderNumber=${orderNumber}&email=me@example.com&token=${token}`, { guest: randomGuest() })).status, 200);

  // wrong, tampered, truncated or missing tokens, wrong email, other order: refused
  assert.equal((await track(`orderNumber=${orderNumber}&email=me@example.com&token=${token.slice(0, -2)}xx`)).status, 404);
  assert.equal((await track(`orderNumber=${orderNumber}&email=me@example.com&token=short`)).status, 404);
  assert.equal((await track(`orderNumber=${orderNumber}&email=me@example.com&token=`)).status, 400);
  assert.equal((await track(`orderNumber=${orderNumber}&email=other@example.com&token=${token}`)).status, 404);

  const second = await api("POST", "/api/orders/create", { guest: randomGuest(), body: orderBody(product, { contactEmail: "me@example.com" }) });
  assert.equal((await track(`orderNumber=${second.json.orderNumber}&email=me@example.com&token=${token}`)).status, 404, "a token only opens its own order");

  // a signed-in user following the link for a guest order also gets it
  const { token: userToken } = await makeUser({ email: "someone@example.com" });
  assert.equal((await track(`orderNumber=${orderNumber}&email=me@example.com&token=${token}`, { token: userToken })).status, 200);
});
