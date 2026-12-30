import {
  api, makeProduct, makeUser, makeAdmin, orderBody, randomGuest, wipeDatabase, stopAll,
  Order, User, Return,
} from "./helpers/setup.js";
import { test, after, beforeEach } from "node:test";
import assert from "node:assert/strict";

after(stopAll);
beforeEach(wipeDatabase);

/** Place a COD order and mark it delivered; returns { order, guest, email, item }. */
async function deliveredOrder({ guest = randomGuest(), email = "buyer@example.com", token, daysAgo = 1 } = {}) {
  const { product } = await makeProduct({ stock: { M: 10 } });
  const res = await api("POST", "/api/orders/create", { guest: token ? undefined : guest, token, body: orderBody(product, { contactEmail: email }) });
  assert.equal(res.status, 200, res.text);

  const at = new Date(Date.now() - daysAgo * 24 * 3600 * 1000);
  await Order.updateOne(
    { _id: res.json.orderId },
    { $set: { orderStatus: "delivered" }, $push: { statusHistory: { status: "delivered", updatedAt: at } } },
  );

  const order = await Order.findById(res.json.orderId);
  return { order, guest, email, item: order.items[0] };
}

const returnBody = (order, item, over = {}) => ({
  orderId: String(order._id),
  items: [{ orderItemId: String(item._id), qty: 1, action: "refund", reason: "Too small" }],
  pickupAddress: "12 MG Road",
  phone: "9999999999",
  ...over,
});

/* ------------------------------------ create ------------------------------------ */

test("the guest device that placed the order can return it, and the answer hides guestId", async () => {
  const { order, item, guest } = await deliveredOrder();

  const res = await api("POST", "/api/returns", { guest, body: returnBody(order, item) });
  assert.equal(res.status, 201, res.text);
  assert.equal(res.json.rma.status, "submitted");
  assert.match(res.json.rma.rmaNumber, /^RMA-\d{8}-\d{6}$/);
  assert.ok(!res.text.includes(guest), "the guest id must not be sent back");
  assert.ok(!("guestId" in res.json.rma));

  assert.equal((await Order.findById(order._id)).orderStatus, "return requested");
});

test("EMAIL ALONE IS NOT PROOF: another device knowing the order email cannot file or read returns", async () => {
  const { order, item, email } = await deliveredOrder({ email: "victim@example.com" });
  const attacker = randomGuest();

  for (const body of [returnBody(order, item, { guestEmail: email }), returnBody(order, item, { email })]) {
    const res = await api("POST", "/api/returns", { guest: attacker, body });
    assert.equal(res.status, 404, "same answer as 'no such order'");
  }
  assert.equal(await Return.countDocuments(), 0);

  const noIdentity = await api("POST", "/api/returns", { body: returnBody(order, item, { guestEmail: email }) });
  assert.equal(noIdentity.status, 404);

  const read = await api("GET", `/api/returns/order/${order.orderNumber}?email=${email}`, { guest: attacker });
  assert.equal(read.status, 404);
});

test("order lookup by number works only for the owner and never exposes the guest id", async () => {
  const { order, item, guest } = await deliveredOrder();
  await api("POST", "/api/returns", { guest, body: returnBody(order, item) });

  const mine = await api("GET", `/api/returns/order/${order.orderNumber}`, { guest });
  assert.equal(mine.status, 200);
  assert.ok(!mine.text.includes(guest));
  assert.ok(!("guestId" in mine.json));

  assert.equal((await api("GET", `/api/returns/order/${order.orderNumber}`, { guest: randomGuest() })).status, 404);
  assert.equal((await api("GET", `/api/returns/order/${order.orderNumber}`)).status, 404);
});

test("account email counts only when that email is VERIFIED (pre-registration cannot hijack returns)", async () => {
  const { order, item } = await deliveredOrder({ email: "owner@example.com" });

  // attacker registered the victim's email first, never proved it
  const attacker = await makeUser({ email: "owner@example.com", verified: false });
  const denied = await api("POST", "/api/returns", { token: attacker.token, body: returnBody(order, item) });
  assert.equal(denied.status, 404);
  assert.equal((await api("GET", `/api/returns/order/${order.orderNumber}`, { token: attacker.token })).status, 404);

  // the same account after the email is verified is allowed
  await User.updateOne({ _id: attacker.user._id }, { isVerified: true });
  const allowed = await api("POST", "/api/returns", { token: attacker.token, body: returnBody(order, item) });
  assert.equal(allowed.status, 201, allowed.text);
});

test("a logged-in user returns their own order; someone else's is 404", async () => {
  const me = await makeUser({ email: "me@example.com" });
  const other = await makeUser({ email: "other@example.com" });
  const { order, item } = await deliveredOrder({ token: me.token });

  assert.equal((await api("POST", "/api/returns", { token: other.token, body: returnBody(order, item) })).status, 404);
  const ok = await api("POST", "/api/returns", { token: me.token, body: returnBody(order, item) });
  assert.equal(ok.status, 201, ok.text);
  assert.ok(!("guestId" in ok.json.rma));
});

test("return rules: delivered only, inside the window, real item, real quantity, no double return", async () => {
  const { order, item, guest } = await deliveredOrder();

  for (const [name, body] of [
    ["unknown item", returnBody(order, item, { items: [{ orderItemId: "507f1f77bcf86cd799439011", qty: 1 }] })],
    ["quantity above ordered", returnBody(order, item, { items: [{ orderItemId: String(item._id), qty: 9 }] })],
    ["zero quantity", returnBody(order, item, { items: [{ orderItemId: String(item._id), qty: 0 }] })],
    ["bad action", returnBody(order, item, { items: [{ orderItemId: String(item._id), qty: 1, action: "steal" }] })],
    ["no items", returnBody(order, item, { items: [] })],
    ["same item twice", returnBody(order, item, { items: [{ orderItemId: String(item._id), qty: 1 }, { orderItemId: String(item._id), qty: 1 }] })],
    ["no order", { items: [{ orderItemId: String(item._id), qty: 1 }] }],
  ]) {
    const res = await api("POST", "/api/returns", { guest, body });
    assert.ok(res.status >= 400 && res.status < 500, `${name} -> ${res.status}`);
  }
  assert.equal(await Return.countDocuments(), 0);

  assert.equal((await api("POST", "/api/returns", { guest, body: returnBody(order, item) })).status, 201);
  const again = await api("POST", "/api/returns", { guest, body: returnBody(order, item) });
  assert.equal(again.status, 400, "the one ordered unit is already in a return");
});

test("a return is refused for undelivered orders and after the return window", async () => {
  const fresh = await deliveredOrder();
  await Order.updateOne({ _id: fresh.order._id }, { $set: { orderStatus: "confirmed" } });
  assert.equal((await api("POST", "/api/returns", { guest: fresh.guest, body: returnBody(fresh.order, fresh.item) })).status, 400);

  const old = await deliveredOrder({ daysAgo: 30 });
  const res = await api("POST", "/api/returns", { guest: old.guest, body: returnBody(old.order, old.item) });
  assert.equal(res.status, 400);
  assert.match(res.json.message, /within \d+ days/);
});

/* ------------------------------------- read ------------------------------------- */

test("my returns and lookup by RMA are scoped to the owner and hide guestId", async () => {
  const a = await deliveredOrder();
  const b = await deliveredOrder();
  const ra = await api("POST", "/api/returns", { guest: a.guest, body: returnBody(a.order, a.item) });
  await api("POST", "/api/returns", { guest: b.guest, body: returnBody(b.order, b.item) });

  const mine = await api("GET", "/api/returns/mine", { guest: a.guest });
  assert.equal(mine.status, 200);
  assert.equal(mine.json.count, 1);
  assert.ok(!mine.text.includes(a.guest));

  const rma = ra.json.rma.rmaNumber;
  const byRma = await api("GET", `/api/returns/${rma}`, { guest: a.guest });
  assert.equal(byRma.status, 200);
  assert.ok(!byRma.text.includes(a.guest));

  assert.equal((await api("GET", `/api/returns/${rma}`, { guest: b.guest })).status, 404);
  assert.equal((await api("GET", `/api/returns/${rma}`)).status, 404);
  assert.equal((await api("GET", "/api/returns/mine")).status, 401);
});

test("admin can read any return and change its status; customers cannot", async () => {
  const { order, item, guest } = await deliveredOrder();
  const created = await api("POST", "/api/returns", { guest, body: returnBody(order, item) });
  const id = created.json.rma._id;
  const admin = await makeAdmin();

  assert.equal((await api("GET", `/api/returns/${created.json.rma.rmaNumber}`, { token: admin.token })).status, 200);
  assert.equal((await api("GET", "/api/returns", { token: admin.token })).status, 200);

  assert.equal((await api("PATCH", `/api/returns/${id}/status`, { guest, body: { status: "approved" } })).status, 401);
  const user = await makeUser();
  assert.equal((await api("PATCH", `/api/returns/${id}/status`, { token: user.token, body: { status: "approved" } })).status, 403);

  assert.equal((await api("PATCH", `/api/returns/${id}/status`, { token: admin.token, body: { status: "bogus" } })).status, 400);
  const ok = await api("PATCH", `/api/returns/${id}/status`, { token: admin.token, body: { status: "approved" } });
  assert.equal(ok.status, 200);
  assert.equal(ok.json.rma.status, "approved");
});

test("customers see the product photo on a return, and never the internal id behind a status change", async () => {
  const { order, item, guest } = await deliveredOrder();
  const created = await api("POST", "/api/returns", { guest, body: returnBody(order, item) });
  assert.equal(created.status, 201, created.text);

  const rma = created.json.rma;
  assert.equal(rma.items[0].image, "https://img.example.com/a.jpg", "the order item's photo is kept on the return");
  assert.ok(rma.statusHistory.length >= 1);
  for (const entry of rma.statusHistory) assert.ok(!("by" in entry), "history must not expose user ids");

  // an admin changes the status: the customer's view must still not show who did it
  const admin = await makeAdmin();
  const changed = await api("PATCH", `/api/returns/${rma._id}/status`, {
    token: admin.token,
    body: { status: "awaiting_shipment", note: "pickup booked" },
  });
  assert.ok([200, 201].includes(changed.status), `status change failed: ${changed.status} ${changed.text}`);

  const mine = await api("GET", `/api/returns/${rma.rmaNumber}`, { guest });
  assert.equal(mine.status, 200);
  const history = mine.json.returnRequest.statusHistory;
  assert.ok(history.length >= 2);
  assert.ok(!mine.text.includes(String(admin.user._id)), "the admin's id must not reach the customer");
  for (const entry of history) assert.ok(!("by" in entry));
});
