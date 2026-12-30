import "./helpers/env.js";
import assert from "node:assert/strict";
import test from "node:test";

import { getEmailTemplate, getOtpEmail } from "../src/utils/emailTemplates.js";

const order = {
  _id: "64b000000000000000000001",
  orderNumber: "DD-2026-0042",
  email: "asha@example.com",
  createdAt: new Date("2026-12-30"),
  paymentMethod: "cod",
  paymentStatus: "pending",
  orderStatus: "packed",
  shippingAddress: { firstName: "<b>Asha</b>", lastName: "Rao", address: "1 Road", city: "Pune", state: "MH", zip: "411001", country: "India", phone: "9876543210" },
  items: [{ title: "Boxy Tee", variant: "M", quantity: 1, total: 499, mainImage: "https://example.com/a.jpg" }],
  subtotal: 499,
  shippingFee: 50,
  total: 549,
};

const STATUSES = [
  "placed", "pending", "confirmed", "dispatched", "shipped", "out for delivery", "delivered", "cancelled", "refunded",
  "return requested", "return approved", "return rejected", "returned",
  "exchange requested", "exchange approved", "exchange rejected", "exchange processing", "exchanged",
  "repair requested", "repair approved", "repair rejected", "repair processing", "repaired",
  "tracking", "update",
];

test("every status renders a complete email (no undefined, order number, tracking link with token)", () => {
  for (const status of STATUSES) {
    const { subject, text, html } = getEmailTemplate({ status, order });

    assert.ok(subject.includes("DD-2026-0042"), `${status}: subject`);
    assert.ok(text.includes("DD-2026-0042"), `${status}: text`);
    assert.ok(html.includes("DD-2026-0042"), `${status}: html`);
    assert.ok(!/undefined|\[object|NaN/.test(html), `${status}: html has a broken value`);
    assert.ok(!/undefined|\[object|NaN/.test(text), `${status}: text has a broken value`);
    assert.match(html, /trackorder\?email=asha%40example\.com&amp;orderNumber=DD-2026-0042&amp;token=/, `${status}: tracking link`);
  }
});

test("customer-supplied text is escaped in the HTML", () => {
  const { html } = getEmailTemplate({ status: "cancelled", order, reason: "<script>alert(1)</script>" });

  assert.ok(!html.includes("<script>alert(1)</script>"));
  assert.ok(!html.includes("<b>Asha</b>"));
  assert.ok(html.includes("&lt;b&gt;Asha&lt;/b&gt;"));
});

test("the admin 'send an update' email says the current status in plain words", () => {
  const { subject, text } = getEmailTemplate({ status: "update", order });

  assert.match(subject, /update/i);
  assert.match(text, /status is now "packed"/);
  assert.ok(!text.includes("<strong") && !text.includes("<div"), "no HTML tags added to the plain-text version");
});

test("sign-in code email shows the code and the real lifetime, with a plain-text twin", () => {
  const { subject, text, html } = getOtpEmail("482915", 10);

  assert.match(subject, /sign-in code/i);
  assert.ok(html.includes("482915") && text.includes("482915"));
  assert.match(html, /10 minutes/);
  assert.match(text, /10 minutes/);
});
