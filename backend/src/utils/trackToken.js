// Signed token for the "Track order" links in emails.
//
// A guest order can normally be tracked only from the browser that placed it (the guest id is the proof of
// ownership; an email + order number alone would let anyone who knows an address walk through order numbers).
// But the link in a confirmation email is opened on any device. So that link carries this token: an HMAC of the
// order id, which only this server can produce. Knowing it proves the link came from one of our emails.
// It does not expire (an order page is read-only and shows what the customer already knows); changing JWT_SECRET
// invalidates every old link.

import crypto from "node:crypto";

const sign = (orderId) =>
  crypto
    .createHmac("sha256", `${process.env.JWT_SECRET}:order-track-link-v1`)
    .update(String(orderId))
    .digest("base64url");

/** The token to put in a tracking link for this order (empty string if the order has no id). */
export function trackToken(order) {
  return order?._id ? sign(order._id) : "";
}

/** True when `token` is the genuine token for this order. */
export function validTrackToken(order, token) {
  if (!order?._id || typeof token !== "string" || !token) return false;

  const expected = Buffer.from(sign(order._id));
  const given = Buffer.from(token);

  return expected.length === given.length && crypto.timingSafeEqual(expected, given);
}
