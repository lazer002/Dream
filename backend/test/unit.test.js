// Pure unit tests: no database, no server.
import "./helpers/env.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { str, email, guestId, quantity, isObjectId } from "../src/utils/validate.js";
import { signAccessToken, signRefreshToken, verifyAccessToken, verifyRefreshToken } from "../src/utils/jwt.js";
import { isMobileClient } from "../src/utils/session.js";
import { normalizeCode } from "../src/utils/coupons.js";
import jwt from "jsonwebtoken";

test("str: trims, rejects non-strings, empty and too long", () => {
  assert.equal(str("  hi  "), "hi");
  assert.equal(str(""), null);
  assert.equal(str("   "), null);
  assert.equal(str(42), null);
  assert.equal(str({ $ne: 1 }), null);
  assert.equal(str(["a"]), null);
  assert.equal(str("a".repeat(11), 10), null);
  assert.equal(str("a".repeat(10), 10), "a".repeat(10));
});

test("email: normalises case and rejects junk", () => {
  assert.equal(email("  Foo@Example.COM "), "foo@example.com");
  for (const bad of ["", "nope", "a@b", "a b@c.com", "@c.com", null, undefined, {}, ["a@b.com"], 5]) {
    assert.equal(email(bad), null, `should reject ${JSON.stringify(bad)}`);
  }
  assert.equal(email(`${"a".repeat(250)}@b.com`), null);
});

test("guestId: accepts uuids and safe tokens only", () => {
  const uuid = "3f2b8c1e-5a4d-4e8a-9b0c-1d2e3f4a5b6c";
  assert.equal(guestId(uuid), uuid);
  assert.equal(guestId(uuid.toUpperCase()), uuid);
  assert.equal(guestId("a_legacy-token_1234567890"), "a_legacy-token_1234567890");
  for (const bad of ["", "short", "undefined", "null", "has space in it 12345", "x".repeat(65), null, {}, 12345678901234567]) {
    assert.equal(guestId(bad), null, `should reject ${JSON.stringify(bad)}`);
  }
});

test("quantity: whole numbers 1..max only", () => {
  assert.equal(quantity(1), 1);
  assert.equal(quantity("3"), 3);
  for (const bad of [0, -1, 1.5, "abc", NaN, Infinity, null, undefined, {}, [], 1e9]) {
    assert.equal(quantity(bad), null, `should reject ${String(bad)}`);
  }
});

test("isObjectId: only 24 hex characters", () => {
  assert.equal(isObjectId("507f1f77bcf86cd799439011"), true);
  assert.equal(isObjectId("507f1f77bcf86cd79943901"), false);
  assert.equal(isObjectId({ $ne: "x" }), false);
  assert.equal(isObjectId(null), false);
});

test("jwt: access and refresh tokens use different secrets", () => {
  const access = signAccessToken({ id: "u1" });
  const refresh = signRefreshToken({ id: "u1", sid: "s1" });

  assert.equal(verifyAccessToken(access).id, "u1");
  assert.equal(verifyRefreshToken(refresh).sid, "s1");
  assert.throws(() => verifyAccessToken(refresh), "a refresh token is not an access token");
  assert.throws(() => verifyRefreshToken(access), "an access token is not a refresh token");
});

test("jwt: tampered, unsigned, and wrong-algorithm tokens are rejected", () => {
  const good = signAccessToken({ id: "u1", role: "user" });
  const [h, p, s] = good.split(".");
  const forgedPayload = Buffer.from(JSON.stringify({ id: "u1", role: "admin" })).toString("base64url");

  assert.throws(() => verifyAccessToken(`${h}.${forgedPayload}.${s}`));
  assert.throws(() => verifyAccessToken(jwt.sign({ id: "u1", role: "admin" }, "wrong-secret")));
  assert.throws(() => verifyAccessToken(jwt.sign({ id: "u1" }, process.env.JWT_SECRET, { algorithm: "HS512" })));

  const none = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString("base64url")}.${p}.`;
  assert.throws(() => verifyAccessToken(none), "alg=none must be refused");
  assert.throws(() => verifyAccessToken("garbage"));
});

test("jwt: an expired token is rejected", () => {
  const expired = jwt.sign({ id: "u1" }, process.env.JWT_SECRET, { algorithm: "HS256", expiresIn: -10 });
  assert.throws(() => verifyAccessToken(expired));
});

test("isMobileClient: only requests with no browser Origin get the refresh token in the body", () => {
  assert.equal(isMobileClient({ headers: {} }), true);
  assert.equal(isMobileClient({ headers: { origin: "https://shop.example.com" } }), false);
  assert.equal(isMobileClient({ headers: { origin: "https://evil.example", "x-platform": "mobile" } }), false);
});

test("normalizeCode: upper-cases, trims, caps length, ignores non-strings", () => {
  assert.equal(normalizeCode("  save10 "), "SAVE10");
  assert.equal(normalizeCode(5), "");
  assert.equal(normalizeCode({ $gt: "" }), "");
  assert.equal(normalizeCode("x".repeat(100)).length, 30);
});
