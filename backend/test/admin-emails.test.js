// Admin: email log + resend, customers list, sending an email to chosen customers, unsubscribe.
import {
  api, emails, makeProduct, makeUser, makeAdmin, orderBody, randomGuest, wipeDatabase, stopAll, tokenFor, Order,
} from "./helpers/setup.js";
import { test, after, beforeEach } from "node:test";
import assert from "node:assert/strict";

import { EmailCampaign } from "../src/models/EmailCampaign.js";
import { EmailLog } from "../src/models/EmailLog.js";
import { Newsletter } from "../src/models/Newsletter.js";
import { unsubscribeToken } from "../src/utils/unsubscribeToken.js";

process.env.EMAIL_CAMPAIGN_DELAY_MS = "0";

// Emails to addresses starting with "fail" are refused by the (fake) email provider.
const stubbed = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = typeof input === "string" ? input : input?.url || String(input);
  if (/resend\.com/.test(url) && /"to":"fail/.test(String(init?.body))) {
    await stubbed(input, init);
    return new Response(JSON.stringify({ name: "validation_error", message: "Invalid recipient", statusCode: 422 }), { status: 422, headers: { "content-type": "application/json" } });
  }
  return stubbed(input, init);
};

after(stopAll);
beforeEach(wipeDatabase);

const settle = async (predicate, ms = 4000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await predicate()) return true;
    await new Promise((r) => setTimeout(r, 25));
  }
  return false;
};

async function placeOrder({ email = "buyer@example.com", guest = randomGuest() } = {}) {
  const { product } = await makeProduct({ stock: { M: 10 } });
  const res = await api("POST", "/api/orders/create", { guest, body: orderBody(product, { contactEmail: email }) });
  assert.equal(res.status, 200, res.text);
  return Order.findById(res.json.orderId);
}

async function admin() {
  const a = await makeAdmin();
  return { token: tokenFor(a.user ?? a), email: (a.user ?? a).email };
}

test("only admins can use the email and customer pages", async () => {
  const user = await makeUser();
  const token = tokenFor(user.user ?? user);

  for (const [method, route, body] of [
    ["GET", "/api/admin/emails"], ["GET", "/api/admin/emails/templates"], ["POST", "/api/admin/emails/resend", { ids: [] }],
    ["POST", "/api/admin/emails/campaign", { subject: "x", message: "y", emails: ["a@b.co"] }], ["GET", "/api/admin/emails/campaigns"],
    ["GET", "/api/admin/customers"], ["GET", "/api/admin/customers/emails"],
  ]) {
    assert.equal((await api(method, route, { body })).status, 401, `${route} without login`);
    assert.equal((await api(method, route, { token, body })).status, 403, `${route} as a customer`);
  }
});

test("every email is logged with what it was; an order email can be resent as another status", async () => {
  const { token } = await admin();
  const order = await placeOrder({ email: "asha@example.com" });

  assert.ok(await settle(async () => (await EmailLog.countDocuments({ to: "asha@example.com", status: "sent" })) > 0), "the confirmation email was logged");

  const list = await api("GET", "/api/admin/emails?kind=order", { token });
  assert.equal(list.status, 200, list.text);
  const row = list.json.items.find((i) => i.to === "asha@example.com");
  assert.equal(row.template, "confirmed");
  assert.equal(row.orderNumber, order.orderNumber);
  assert.ok(list.json.stats.sent >= 1);

  const before = emails().length;
  const resent = await api("POST", "/api/admin/emails/resend", { token, body: { ids: [row._id], template: "shipped" } });
  assert.equal(resent.status, 200, resent.text);
  assert.equal(resent.json.sent, 1);
  assert.equal(emails().length, before + 1);
  assert.match(emails().at(-1).subject, /shipped/i);

  const shipped = await EmailLog.findOne({ template: "shipped" });
  assert.equal(String(shipped.resendOf), row._id);
  assert.equal(shipped.status, "sent");

  const bad = await api("POST", "/api/admin/emails/resend", { token, body: { ids: [row._id], template: "nonsense" } });
  assert.equal(bad.status, 400);
});

test("a failed email shows as failed with the reason, and a successful resend clears it from the failed count", async () => {
  const { token } = await admin();
  const order = await placeOrder({ email: "ok@example.com" });
  await settle(async () => (await EmailLog.countDocuments({ status: "sent" })) > 0);

  // an email that failed earlier
  const failed = await EmailLog.create({ to: "ok@example.com", subject: "Your order has shipped", kind: "order", template: "shipped", status: "failed", error: "Provider timeout", attempts: 1, order: order._id, orderNumber: order.orderNumber });

  let list = await api("GET", "/api/admin/emails?status=failed", { token });
  assert.equal(list.json.total, 1);
  assert.equal(list.json.items[0].error, "Provider timeout");
  assert.equal(list.json.stats.failed, 1);

  const r = await api("POST", "/api/admin/emails/resend", { token, body: { ids: [String(failed._id)] } });
  assert.equal(r.json.sent, 1, r.text);

  list = await api("GET", "/api/admin/emails?status=failed", { token });
  assert.equal(list.json.total, 0, "resent, so no longer counted as failed");
  assert.equal(list.json.stats.failed, 0);

  // the same row was fixed (no second row)
  const fixed = await EmailLog.findById(failed._id);
  assert.equal(fixed.status, "sent");
  assert.equal(fixed.error, "");
  assert.equal(fixed.attempts, 2);
  assert.equal(await EmailLog.countDocuments({ to: "ok@example.com", template: "shipped" }), 1);

  // a different email sent from a failed row leaves that row failed, but marked as handled
  const failed2 = await EmailLog.create({ to: "ok@example.com", subject: "x", kind: "order", template: "confirmed", status: "failed", error: "boom", attempts: 1, order: order._id, orderNumber: order.orderNumber });
  const other = await api("POST", "/api/admin/emails/resend", { token, body: { ids: [String(failed2._id)], template: "delivered" } });
  assert.equal(other.json.sent, 1, other.text);
  const row2 = await EmailLog.findById(failed2._id);
  assert.equal(row2.status, "failed");
  assert.ok(row2.resentAt);
  assert.equal((await api("GET", "/api/admin/emails", { token })).json.stats.failed, 0);
});

test("sign-in code emails are logged without the code and cannot be resent", async () => {
  const { token } = await admin();

  const send = await api("POST", "/api/auth/otp/send", { body: { email: "otp@example.com" } });
  assert.equal(send.status, 200, send.text);

  const row = await EmailLog.findOne({ kind: "otp" });
  assert.equal(row.to, "otp@example.com");
  assert.equal(row.status, "sent");
  assert.ok(!JSON.stringify(row.toObject()).match(/\b\d{6}\b/), "the code is not stored");

  const r = await api("POST", "/api/admin/emails/resend", { token, body: { ids: [String(row._id)] } });
  assert.equal(r.status, 400);
});

test("send an order email of a chosen type to an order that has no log yet", async () => {
  const { token } = await admin();
  const order = await placeOrder({ email: "late@example.com" });
  await EmailLog.deleteMany({});

  const ok = await api("POST", "/api/admin/emails/order", { token, body: { orderNumber: order.orderNumber, template: "delivered" } });
  assert.equal(ok.status, 200, ok.text);
  assert.equal(ok.json.to, "late@example.com");
  assert.equal((await EmailLog.findOne({ template: "delivered" })).status, "sent");

  assert.equal((await api("POST", "/api/admin/emails/order", { token, body: { orderNumber: "DD-1999-0001", template: "delivered" } })).status, 404);
  assert.equal((await api("POST", "/api/admin/emails/order", { token, body: { orderNumber: order.orderNumber, template: "?" } })).status, 400);
});

test("customers: accounts, guests who ordered and newsletter subscribers in one list with segments", async () => {
  const { token } = await admin();
  const reg = await makeUser({ email: "reg@example.com" });
  await placeOrder({ email: "guest@example.com" });
  await Newsletter.create({ email: "news@example.com" });
  await Newsletter.create({ email: "gone@example.com", subscribed: false, unsubscribedAt: new Date() });

  const all = await api("GET", "/api/admin/customers", { token });
  assert.equal(all.status, 200, all.text);
  const byEmail = Object.fromEntries(all.json.items.map((c) => [c.email, c]));
  assert.ok(byEmail["reg@example.com"].registered);
  assert.equal(byEmail["guest@example.com"].orders, 1);
  assert.ok(byEmail["guest@example.com"].spent > 0);
  assert.equal(byEmail["news@example.com"].subscribed, true);
  assert.equal(byEmail["gone@example.com"].optedOut, true);

  const seg = async (segment) => (await api("GET", `/api/admin/customers/emails?segment=${segment}`, { token })).json.emails;
  assert.deepEqual(await seg("guest"), ["guest@example.com"]);
  assert.deepEqual(await seg("subscribed"), ["news@example.com"]);
  assert.deepEqual(await seg("unsubscribed"), ["gone@example.com"]);
  assert.ok((await seg("never-bought")).includes("reg@example.com"));

  const search = await api("GET", "/api/admin/customers?q=GUEST@", { token });
  assert.equal(search.json.total, 1);
  assert.ok(reg);
});

test("campaign: cleans the list, skips unsubscribed people, sends in the background, shows failures, adds an unsubscribe link", async () => {
  const { token } = await admin();
  await Newsletter.create({ email: "gone@example.com", subscribed: false, unsubscribedAt: new Date() });

  const before = emails().length;
  const res = await api("POST", "/api/admin/emails/campaign", {
    token,
    body: {
      subject: "Winter drop, {{firstName}}",
      message: "Hi {{firstName}},\n\nThe winter drop is live.",
      ctaLabel: "Shop now",
      ctaUrl: "https://garrib.com/products",
      emails: ["a@example.com", "A@example.com", "not-an-email", "gone@example.com", "fail@example.com", "b@example.com"],
    },
  });

  assert.equal(res.status, 202, res.text);
  assert.equal(res.json.queued, 3);
  assert.deepEqual(res.json.skipped, { invalid: 1, duplicate: 1, optedOut: 1 });

  const campaignId = res.json.campaignId;
  assert.ok(await settle(async () => (await EmailCampaign.findById(campaignId)).status === "done"), "campaign finished");

  assert.equal(emails().length - before, 3);
  const sent = emails().slice(before).find((e) => e.to === "a@example.com");
  assert.match(sent.html, /unsubscribe\?email=a%40example\.com&amp;token=/);
  assert.match(sent.html, /Hi there,/, "unknown first name falls back to 'there'");
  assert.equal(sent.headers["List-Unsubscribe"].startsWith("<"), true);

  const counts = await api("GET", "/api/admin/emails/campaigns", { token });
  const c = counts.json.items.find((i) => String(i._id) === String(campaignId));
  assert.equal(c.sent, 2);
  assert.equal(c.failed, 1);
  assert.equal(c.skippedOptedOut, 1);

  const failedRow = await EmailLog.findOne({ campaign: campaignId, status: "failed" });
  assert.equal(failedRow.to, "fail@example.com");
  assert.match(failedRow.error, /Invalid recipient/);

  // resending the failed one still fails (the provider still refuses it) and is reported, not hidden
  const again = await api("POST", "/api/admin/emails/resend", { token, body: { ids: [String(failedRow._id)] } });
  assert.equal(again.status, 502);
  assert.equal(await EmailLog.countDocuments({ campaign: campaignId, to: "fail@example.com" }), 1, "no second row");
  assert.equal((await EmailLog.findById(failedRow._id)).attempts, 2);
});

test("campaign: a service notice goes to everyone listed; a missing subject or empty list is refused; test goes to the admin only", async () => {
  const { token, email } = await admin();
  await Newsletter.create({ email: "gone@example.com", subscribed: false, unsubscribedAt: new Date() });

  const service = await api("POST", "/api/admin/emails/campaign", { token, body: { subject: "Store closed Sunday", message: "We ship again Monday.", type: "service", emails: ["gone@example.com"] } });
  assert.equal(service.status, 202, service.text);
  assert.equal(service.json.skipped.optedOut, 0);

  assert.equal((await api("POST", "/api/admin/emails/campaign", { token, body: { message: "x", emails: ["a@example.com"] } })).status, 400);
  assert.equal((await api("POST", "/api/admin/emails/campaign", { token, body: { subject: "x", message: "y", emails: [] } })).status, 400);
  assert.equal((await api("POST", "/api/admin/emails/campaign", { token, body: { subject: "x", message: "y", ctaLabel: "Go", ctaUrl: "javascript:alert(1)", emails: ["a@example.com"] } })).status, 400);

  const test = await api("POST", "/api/admin/emails/campaign/test", { token, body: { subject: "Hello", message: "Preview" } });
  assert.equal(test.status, 200, test.text);
  assert.equal(emails().at(-1).to, email);
});

test("campaign by filter: 'everyone subscribed' resolves the list on the server", async () => {
  const { token } = await admin();
  await Newsletter.create({ email: "one@example.com" });
  await Newsletter.create({ email: "two@example.com" });

  const res = await api("POST", "/api/admin/emails/campaign", { token, body: { subject: "News", message: "Hello", filter: { segment: "subscribed" } } });
  assert.equal(res.status, 202, res.text);
  assert.equal(res.json.queued, 2);
});

test("unsubscribe link: needs the signed token; works for an address that never subscribed", async () => {
  const bad = await api("POST", "/api/newsletter/optout", { body: { email: "x@example.com", token: "nope" } });
  assert.equal(bad.status, 400);

  const ok = await api("POST", "/api/newsletter/optout", { body: { email: "x@example.com", token: unsubscribeToken("x@example.com") } });
  assert.equal(ok.status, 200, ok.text);

  const row = await Newsletter.findOne({ email: "x@example.com" });
  assert.equal(row.subscribed, false);
  assert.ok(row.unsubscribedAt);

  // the token belongs to one address only
  assert.equal((await api("POST", "/api/newsletter/optout", { body: { email: "y@example.com", token: unsubscribeToken("x@example.com") } })).status, 400);
});
