import {
  api, makeProduct, makeUser, orderBody, randomGuest, wipeDatabase, stopAll,
  Order, Inventory, Coupon, Payment, razorpay,
} from "./helpers/setup.js";
import { test, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";

after(stopAll);
beforeEach(wipeDatabase);

const stockOf = async (product, size = "M") => (await Inventory.findOne({ product: product._id })).stock.get(size);

const sign = (raw, secret = process.env.RAZORPAY_WEBHOOK_SECRET) => crypto.createHmac("sha256", secret).update(raw).digest("hex");

/** POST a payment.captured webhook for a Razorpay order. */
async function capture({ razorpayOrderId, amount, paymentId = `pay_${crypto.randomBytes(5).toString("hex")}`, currency = "INR", signature, event = "payment.captured" }) {
  const raw = JSON.stringify({ event, payload: { payment: { entity: { id: paymentId, order_id: razorpayOrderId, amount: Math.round(amount * 100), currency } } } });

  return api("POST", "/api/orders/webhook", {
    raw: true,
    body: raw,
    headers: { "content-type": "application/json", "x-razorpay-signature": signature ?? sign(raw) },
  });
}

async function placeOnlineOrder(product, { guest = randomGuest(), ...over } = {}) {
  const res = await api("POST", "/api/orders/create", { guest, body: orderBody(product, { paymentMethod: "razorpay", ...over }) });
  assert.equal(res.status, 200, res.text);
  return { guest, ...res.json, order: await Order.findById(res.json.orderId) };
}

const refunds = () => razorpay.calls.filter((c) => /\/refund$/.test(c.url));

/* ---------------------------------- signature ---------------------------------- */

test("webhook rejects a missing or wrong signature and changes nothing", async () => {
  const { product } = await makeProduct({ stock: { M: 3 } });
  const o = await placeOnlineOrder(product);

  const raw = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: "pay_x", order_id: o.razorpayOrderId, amount: o.amount * 100, currency: "INR" } } } });

  const none = await api("POST", "/api/orders/webhook", { raw: true, body: raw, headers: { "content-type": "application/json" } });
  assert.equal(none.status, 400);

  for (const signature of ["deadbeef", sign(raw, "another-secret"), sign(raw).toUpperCase().slice(0, 10), ""]) {
    const res = await api("POST", "/api/orders/webhook", { raw: true, body: raw, headers: { "content-type": "application/json", "x-razorpay-signature": signature } });
    assert.equal(res.status, 400, `signature ${signature.slice(0, 12)}`);
  }

  const tampered = await api("POST", "/api/orders/webhook", { raw: true, body: raw.replace(`${o.amount * 100}`, "100"), headers: { "content-type": "application/json", "x-razorpay-signature": sign(raw) } });
  assert.equal(tampered.status, 400, "body changed after signing");

  assert.equal((await Order.findById(o.orderId)).paymentStatus, "pending");
  assert.equal(await stockOf(product), 3);
});

test("webhook: unrelated events are acknowledged and ignored", async () => {
  const raw = JSON.stringify({ event: "order.paid", payload: {} });
  const res = await api("POST", "/api/orders/webhook", { raw: true, body: raw, headers: { "content-type": "application/json", "x-razorpay-signature": sign(raw) } });
  assert.equal(res.status, 200);
});

/* ---------------------------------- happy path ---------------------------------- */

test("a valid captured payment confirms the order, takes stock, and is idempotent", async () => {
  const { product } = await makeProduct({ stock: { M: 3 } });
  const o = await placeOnlineOrder(product);

  const first = await capture({ razorpayOrderId: o.razorpayOrderId, amount: o.amount, paymentId: "pay_ok1" });
  assert.equal(first.status, 200);

  const order = await Order.findById(o.orderId);
  assert.equal(order.paymentStatus, "paid");
  assert.equal(order.orderStatus, "confirmed");
  assert.equal(await stockOf(product), 2);
  assert.equal((await Payment.findOne({ orderId: order._id })).status, "paid");

  // Razorpay redelivers the same webhook
  const again = await capture({ razorpayOrderId: o.razorpayOrderId, amount: o.amount, paymentId: "pay_ok1" });
  assert.equal(again.status, 200);
  assert.equal(await stockOf(product), 2, "stock is not taken twice");
  assert.equal(refunds().length, 0);
});

test("webhook refuses a wrong amount, wrong currency or unknown Razorpay order (no confirmation)", async () => {
  const { product } = await makeProduct({ stock: { M: 3 } });
  const o = await placeOnlineOrder(product);

  const wrongAmount = await capture({ razorpayOrderId: o.razorpayOrderId, amount: 1 });
  assert.notEqual(wrongAmount.status, 200);

  const wrongCurrency = await capture({ razorpayOrderId: o.razorpayOrderId, amount: o.amount, currency: "USD" });
  assert.notEqual(wrongCurrency.status, 200);

  const unknown = await capture({ razorpayOrderId: "order_unknown", amount: o.amount });
  assert.notEqual(unknown.status, 200);

  const order = await Order.findById(o.orderId);
  assert.equal(order.paymentStatus, "pending");
  assert.equal(order.orderStatus, "pending");
  assert.equal(await stockOf(product), 3);
});

/* ------------------------------ cancelled order paid ------------------------------ */

test("a payment arriving for a CANCELLED order is refunded and never re-confirms the order", async () => {
  const { product } = await makeProduct({ stock: { M: 3 } });
  const o = await placeOnlineOrder(product);

  const cancel = await api("PUT", "/api/orders/cancel", { guest: o.guest, body: { orderId: String(o.orderId) } });
  assert.equal(cancel.status, 200, cancel.text);

  const hook = await capture({ razorpayOrderId: o.razorpayOrderId, amount: o.amount, paymentId: "pay_late" });
  assert.equal(hook.status, 200);

  const order = await Order.findById(o.orderId);
  assert.equal(order.orderStatus, "cancelled", "stays cancelled");
  assert.equal(await stockOf(product), 3, "no stock taken");
  assert.equal(refunds().length, 1, "money is returned");
  assert.match(refunds()[0].url, /pay_late/);
  assert.equal((await Payment.findOne({ orderId: order._id })).status, "refunded");

  // delivered twice: still only one refund
  await capture({ razorpayOrderId: o.razorpayOrderId, amount: o.amount, paymentId: "pay_late" });
  assert.equal(refunds().length, 1, "no double refund");
});

test("if the refund call fails, the payment stays 'paid' so a redelivery can retry it", async () => {
  const { product } = await makeProduct({ stock: { M: 3 } });
  const o = await placeOnlineOrder(product);
  await api("PUT", "/api/orders/cancel", { guest: o.guest, body: { orderId: String(o.orderId) } });

  razorpay.refundFails = true;
  assert.equal((await capture({ razorpayOrderId: o.razorpayOrderId, amount: o.amount, paymentId: "pay_retry" })).status, 200);
  assert.equal((await Payment.findOne({ orderId: o.orderId })).status, "paid");

  razorpay.refundFails = false;
  assert.equal((await capture({ razorpayOrderId: o.razorpayOrderId, amount: o.amount, paymentId: "pay_retry" })).status, 200);
  assert.equal((await Payment.findOne({ orderId: o.orderId })).status, "refunded");
});

/* ------------------------------ stock sold out meanwhile ------------------------------ */

test("paid but the stock sold out meanwhile: order cancelled and refunded, no negative stock", async () => {
  const { product } = await makeProduct({ stock: { M: 1 } });
  const online = await placeOnlineOrder(product);

  // someone else buys the last unit with COD first
  const cod = await api("POST", "/api/orders/create", { guest: randomGuest(), body: orderBody(product, { contactEmail: "fast@example.com" }) });
  assert.equal(cod.status, 200);
  assert.equal(await stockOf(product), 0);

  const hook = await capture({ razorpayOrderId: online.razorpayOrderId, amount: online.amount, paymentId: "pay_oos" });
  assert.equal(hook.status, 200);

  assert.equal((await Order.findById(online.orderId)).orderStatus, "cancelled");
  assert.equal(await stockOf(product), 0);
  assert.equal(refunds().length, 1);
});

/* ------------------------------------ coupons ------------------------------------ */

test("COUPON: several unpaid online orders carry a one-time code; only the first PAID one keeps it", async () => {
  await Coupon.create({ code: "ONETIME", type: "percent", value: 10, perUserLimit: 1, usageLimit: 0 });
  const { product } = await makeProduct({ price: 1000, stock: { M: 10 } });
  const guest = randomGuest();

  // the exploit: same customer opens many payment sessions with the same code
  const a = await placeOnlineOrder(product, { guest, discountCode: "ONETIME", contactEmail: "same@example.com" });
  const b = await placeOnlineOrder(product, { guest, discountCode: "ONETIME", contactEmail: "same@example.com" });
  const c = await placeOnlineOrder(product, { guest, discountCode: "ONETIME", contactEmail: "same@example.com" });
  assert.equal(a.order.couponDiscount, 100);

  assert.equal((await capture({ razorpayOrderId: a.razorpayOrderId, amount: a.amount, paymentId: "pay_a" })).status, 200);
  assert.equal((await Order.findById(a.orderId)).orderStatus, "confirmed");

  assert.equal((await capture({ razorpayOrderId: b.razorpayOrderId, amount: b.amount, paymentId: "pay_b" })).status, 200);
  assert.equal((await capture({ razorpayOrderId: c.razorpayOrderId, amount: c.amount, paymentId: "pay_c" })).status, 200);

  assert.equal((await Order.findById(b.orderId)).orderStatus, "cancelled", "second use of the code is cancelled");
  assert.equal((await Order.findById(c.orderId)).orderStatus, "cancelled");
  assert.equal(refunds().length, 2, "and refunded");
  assert.equal(await stockOf(product), 9, "only one unit sold");
});

test("COUPON: a code removed or unlimited meanwhile does not punish the customer", async () => {
  await Coupon.create({ code: "GONE", type: "percent", value: 10, perUserLimit: 1 });
  const { product } = await makeProduct({ price: 1000, stock: { M: 10 } });
  const o = await placeOnlineOrder(product, { discountCode: "GONE", contactEmail: "x@example.com" });

  await Coupon.deleteOne({ code: "GONE" });

  assert.equal((await capture({ razorpayOrderId: o.razorpayOrderId, amount: o.amount })).status, 200);
  assert.equal((await Order.findById(o.orderId)).orderStatus, "confirmed");
  assert.equal(refunds().length, 0);
});

test("COUPON: two different customers, global limit 1: second paid order is refunded", async () => {
  await Coupon.create({ code: "FIRSTONLY", type: "fixed", value: 100, perUserLimit: 0, usageLimit: 1 });
  const { product } = await makeProduct({ price: 1000, stock: { M: 10 } });

  const a = await placeOnlineOrder(product, { discountCode: "FIRSTONLY", contactEmail: "a@example.com" });
  const b = await placeOnlineOrder(product, { discountCode: "FIRSTONLY", contactEmail: "b@example.com" });

  await capture({ razorpayOrderId: b.razorpayOrderId, amount: b.amount, paymentId: "pay_b2" });
  await capture({ razorpayOrderId: a.razorpayOrderId, amount: a.amount, paymentId: "pay_a2" });

  assert.equal((await Order.findById(b.orderId)).orderStatus, "confirmed", "paid first, keeps the code");
  assert.equal((await Order.findById(a.orderId)).orderStatus, "cancelled");
  assert.equal(refunds().length, 1);
});

/* ------------------------------- payment-success ------------------------------- */

test("payment-success verifies the signature and the captured payment but never confirms by itself", async () => {
  const { product } = await makeProduct({ stock: { M: 3 } });
  const o = await placeOnlineOrder(product);
  const paymentId = "pay_verify";
  const good = crypto.createHmac("sha256", process.env.RAZORPAY_SECRET).update(`${o.razorpayOrderId}|${paymentId}`).digest("hex");

  const body = { orderId: String(o.orderId), razorpay_order_id: o.razorpayOrderId, razorpay_payment_id: paymentId, razorpay_signature: good };

  assert.equal((await api("POST", "/api/orders/payment-success", { body: { ...body, razorpay_signature: "bad" } })).status, 400);
  assert.equal((await api("POST", "/api/orders/payment-success", { body: { orderId: body.orderId } })).status, 400);

  razorpay.payment = { id: paymentId, status: "authorized", order_id: o.razorpayOrderId, amount: o.amount * 100, currency: "INR" };
  assert.equal((await api("POST", "/api/orders/payment-success", { body })).status, 400, "not captured yet");

  razorpay.payment = { id: paymentId, status: "captured", order_id: o.razorpayOrderId, amount: 100, currency: "INR" };
  assert.equal((await api("POST", "/api/orders/payment-success", { body })).status, 400, "amount mismatch");

  razorpay.payment = { id: paymentId, status: "captured", order_id: o.razorpayOrderId, amount: o.amount * 100, currency: "INR" };
  const ok = await api("POST", "/api/orders/payment-success", { body });
  assert.equal(ok.status, 200);
  assert.equal(ok.json.verified, true);
  assert.equal(ok.json.confirmed, false);

  const order = await Order.findById(o.orderId);
  assert.equal(order.paymentStatus, "pending", "only the webhook confirms");
  assert.equal(await stockOf(product), 3);
});

test("payment-success cannot be used to attach someone else's payment to another order", async () => {
  const { product } = await makeProduct({ stock: { M: 5 } });
  const a = await placeOnlineOrder(product);
  const b = await placeOnlineOrder(product);
  const paymentId = "pay_swap";
  const sig = crypto.createHmac("sha256", process.env.RAZORPAY_SECRET).update(`${a.razorpayOrderId}|${paymentId}`).digest("hex");
  razorpay.payment = { id: paymentId, status: "captured", order_id: a.razorpayOrderId, amount: a.amount * 100, currency: "INR" };

  const res = await api("POST", "/api/orders/payment-success", {
    body: { orderId: String(b.orderId), razorpay_order_id: a.razorpayOrderId, razorpay_payment_id: paymentId, razorpay_signature: sig },
  });
  assert.equal(res.status, 400);
});
