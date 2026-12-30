// Signed token for the "Unsubscribe" link in campaign emails (same idea as utils/trackToken.js).
// Anyone can open the link, but only this server can make a valid one, so nobody can unsubscribe
// somebody else's address by guessing a URL.

import crypto from "node:crypto";

const sign = (email) =>
  crypto
    .createHmac("sha256", `${process.env.JWT_SECRET}:newsletter-unsubscribe-v1`)
    .update(String(email).trim().toLowerCase())
    .digest("base64url");

export const unsubscribeToken = (email) => (email ? sign(email) : "");

export function validUnsubscribeToken(email, token) {
  if (!email || typeof token !== "string" || !token) return false;

  const expected = Buffer.from(sign(email));
  const given = Buffer.from(token);

  return expected.length === given.length && crypto.timingSafeEqual(expected, given);
}
