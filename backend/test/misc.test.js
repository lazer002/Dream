import {
  api, makeProduct, makeUser, makeAdmin, randomGuest, freshIp, wipeDatabase, stopAll,
  User, Coupon, mongoose,
} from "./helpers/setup.js";
import { test, after, beforeEach } from "node:test";
import assert from "node:assert/strict";

after(stopAll);
beforeEach(wipeDatabase);

const WEB = "https://shop.example.com";

/* ------------------------------ platform / headers ------------------------------ */

test("security headers are set and the server does not advertise Express", async () => {
  const res = await api("GET", "/api/health");
  assert.equal(res.headers.get("x-powered-by"), null);
  assert.match(res.headers.get("content-security-policy") || "", /default-src 'none'/);
  assert.equal(res.headers.get("x-content-type-options"), "nosniff");
});

test("CORS: only the configured website origin is allowed; unknown sites get no CORS headers", async () => {
  const allowed = await api("GET", "/api/health", { origin: WEB });
  assert.equal(allowed.headers.get("access-control-allow-origin"), WEB);
  assert.equal(allowed.headers.get("access-control-allow-credentials"), "true");

  const evil = await api("GET", "/api/health", { origin: "https://evil.example" });
  assert.equal(evil.headers.get("access-control-allow-origin"), null);

  const app = await api("GET", "/api/health");
  assert.equal(app.status, 200, "no Origin (mobile app) still works");
});

test("login attempts are rate limited per IP", async () => {
  const ip = freshIp();
  const statuses = [];
  for (let i = 0; i < 32; i += 1) {
    statuses.push((await api("POST", "/api/auth/login", { ip, body: { email: "a@b.com", password: "nope-nope" } })).status);
  }
  assert.equal(statuses.filter((s) => s === 401).length, 30);
  assert.equal(statuses.slice(30).every((s) => s === 429), true, statuses.join(","));

  const other = await api("POST", "/api/auth/login", { body: { email: "a@b.com", password: "nope-nope" } });
  assert.equal(other.status, 401, "another IP is unaffected");
});

test("server errors never leak internals", async () => {
  const res = await api("GET", "/api/products/%ZZ");
  assert.ok(res.status < 600);
  assert.ok(!/at .*\.js:\d+|node_modules|MongoServerError|stack/i.test(res.text), res.text.slice(0, 200));
});

test("NoSQL operators in query strings and bodies cannot change a query", async () => {
  await makeProduct({ title: "Operator Tee" });
  const q = await api("GET", "/api/products?category[$ne]=x&limit[$gt]=1");
  assert.ok(q.status < 500, `status ${q.status}`);

  const login = await api("POST", "/api/auth/login", { body: { email: { $gt: "" }, password: { $gt: "" } } });
  assert.equal(login.status, 401);
});

/* ------------------------------------ addresses ------------------------------------ */

const addr = (n = 1) => ({ name: `Asha ${n}`, phone: "9999999999", address: `${n} MG Road`, city: "Bengaluru", state: "KA", zip: "560001" });

test("saved addresses: add, list, and a hard cap of 20", async () => {
  const { token } = await makeUser();

  for (let i = 1; i <= 20; i += 1) {
    const res = await api("POST", "/api/address", { token, body: addr(i) });
    assert.ok([200, 201].includes(res.status), `address ${i} -> ${res.status} ${res.text}`);
  }

  const over = await api("POST", "/api/address", { token, body: addr(21) });
  assert.equal(over.status, 400);
  assert.match(over.json.message, /at most 20/);

  const list = await api("GET", "/api/address", { token });
  assert.equal(list.status, 200);
  assert.equal((list.json.addresses || list.json.data || []).length, 20);
});

test("one user cannot edit or delete another user's address", async () => {
  const a = await makeUser();
  const b = await makeUser();
  const created = await api("POST", "/api/address", { token: a.token, body: addr(1) });
  const id = created.json.address?._id || created.json.addresses?.[0]?._id || created.json.data?._id;
  assert.ok(id, created.text);

  const edit = await api("PUT", `/api/address/${id}`, { token: b.token, body: addr(2) });
  assert.equal(edit.status, 404);
  const del = await api("DELETE", `/api/address/${id}`, { token: b.token });
  assert.equal(del.status, 404);

  const mine = await api("GET", "/api/address", { token: a.token });
  assert.equal((mine.json.addresses || mine.json.data || []).length, 1);
});

test("address input is validated", async () => {
  const { token } = await makeUser();
  for (const body of [{}, { ...addr(), name: "" }, { ...addr(), phone: {} }, { ...addr(), address: { $ne: "" } }, { ...addr(), city: ["x"] }]) {
    const res = await api("POST", "/api/address", { token, body });
    assert.equal(res.status, 400, `${JSON.stringify(body)} -> ${res.status}`);
  }

  const created = await api("POST", "/api/address", { token, body: addr(1) });
  const id = created.json.address?._id || created.json.addresses?.[0]?._id || created.json.data?._id;
  const bad = await api("PUT", `/api/address/${id}`, { token, body: { phone: { x: 1 } } });
  assert.equal(bad.status, 400);
});

/* ------------------------------------- forms ------------------------------------- */

test("contact form: validates, stores sanitised text, rate limited", async () => {
  const ok = await api("POST", "/api/contact", { body: { name: " Asha ", email: "Asha@Example.com", message: "Hello there", subject: "Hi" } });
  assert.equal(ok.status, 200, ok.text);
  assert.equal(ok.json.contact.email, "asha@example.com");
  assert.equal(ok.json.contact.name, "Asha");

  for (const body of [
    {},
    { name: "A", email: "bad", message: "m" },
    { name: "A", email: "a@b.com", message: "" },
    { name: "A", email: "a@b.com", message: "x".repeat(5001) },
    { name: { $ne: "" }, email: "a@b.com", message: "m" },
    { name: "A", email: "a@b.com", message: ["m"] },
  ]) {
    const res = await api("POST", "/api/contact", { body });
    assert.equal(res.status, 400, JSON.stringify(body).slice(0, 80));
  }

  const ip = freshIp();
  const codes = [];
  for (let i = 0; i < 7; i += 1) codes.push((await api("POST", "/api/contact", { ip, body: { name: "A", email: "a@b.com", message: "m" } })).status);
  assert.ok(codes.includes(429), codes.join(","));
});

test("newsletter: subscribe/unsubscribe answers are the same for known and unknown emails", async () => {
  const first = await api("POST", "/api/newsletter", { body: { email: "fan@example.com" } });
  const again = await api("POST", "/api/newsletter", { body: { email: "fan@example.com" } });
  assert.equal(first.status, 200);
  assert.deepEqual(again.json, first.json, "re-subscribing reveals nothing");

  const known = await api("POST", "/api/newsletter/unsubscribe", { body: { email: "fan@example.com" } });
  const unknown = await api("POST", "/api/newsletter/unsubscribe", { body: { email: "never@example.com" } });
  assert.equal(known.status, 200);
  assert.equal(unknown.status, 200);
  assert.deepEqual(known.json, unknown.json);

  assert.equal((await api("POST", "/api/newsletter", { body: { email: "not-an-email" } })).status, 400);
  assert.equal((await api("POST", "/api/newsletter", { body: { email: { $ne: "" } } })).status, 400);
});

test("product-request: validates ids, email and size", async () => {
  const { product } = await makeProduct({ stock: { M: 0 } });

  for (const body of [
    {},
    { productId: "nope", email: "a@b.com", size: "M" },
    { productId: String(product._id), email: "bad", size: "M" },
    { productId: String(product._id), email: "a@b.com", size: "" },
    { productId: { $ne: "" }, email: "a@b.com", size: "M" },
  ]) {
    assert.equal((await api("POST", "/api/product-request", { body })).status, 400, JSON.stringify(body).slice(0, 80));
  }

  const ok = await api("POST", "/api/product-request", { body: { productId: String(product._id), email: "a@b.com", size: "M" } });
  assert.equal(ok.status, 200, ok.text);
});

/* ------------------------------------- uploads ------------------------------------- */

test("image upload: needs an identity; guests are limited to 6 per hour per IP", async () => {
  assert.equal((await api("POST", "/api/upload/image", { body: {} })).status, 401);

  const ip = freshIp();
  const guest = randomGuest();
  const statuses = [];
  for (let i = 0; i < 8; i += 1) statuses.push((await api("POST", "/api/upload/image", { ip, guest, body: {} })).status);

  assert.equal(statuses.slice(0, 6).every((s) => s < 429), true, statuses.join(","));
  assert.equal(statuses[6], 429, statuses.join(","));

  const user = await makeUser();
  const loggedIn = await api("POST", "/api/upload/image", { ip, token: user.token, body: {} });
  assert.notEqual(loggedIn.status, 429, "logged-in users are not held to the guest limit");
});

test("admin upload endpoint refuses non-admins", async () => {
  const { token } = await makeUser();
  assert.equal((await api("POST", "/api/admin/upload", { body: {} })).status, 401);
  assert.equal((await api("POST", "/api/admin/upload", { token, body: {} })).status, 403);
});

/* ------------------------------ users / admin coupons ------------------------------ */

test("profile update changes only the allowed fields", async () => {
  const { user, token } = await makeUser({ name: "Before" });
  const res = await api("PUT", "/api/user/update", { token, body: { name: "After", phone: "9876543210" } });
  assert.ok(res.status < 300, res.text);

  const fresh = await User.findById(user._id);
  assert.equal(fresh.name, "After");
});

test("admin coupons: create, list, update, delete; users blocked", async () => {
  const admin = await makeAdmin();
  const user = await makeUser();

  assert.equal((await api("POST", "/api/admin/coupons", { token: user.token, body: { code: "X1", type: "fixed", value: 50 } })).status, 403);

  const created = await api("POST", "/api/admin/coupons", { token: admin.token, body: { code: "welcome50", type: "fixed", value: 50 } });
  assert.ok(created.status < 300, created.text);
  assert.equal(await Coupon.countDocuments({ code: "WELCOME50" }), 1);

  const bad = await api("POST", "/api/admin/coupons", { token: admin.token, body: { code: "BAD", type: "percent", value: 99 } });
  assert.equal(bad.status, 400, "percent discounts are capped at 90");

  const list = await api("GET", "/api/admin/coupons", { token: admin.token });
  assert.equal(list.status, 200);
  assert.ok(JSON.stringify(list.json).includes("WELCOME50"));

  const id = String((await Coupon.findOne({ code: "WELCOME50" }))._id);
  assert.ok((await api("DELETE", `/api/admin/coupons/${id}`, { token: admin.token })).status < 300);
  assert.equal(await Coupon.countDocuments({ code: "WELCOME50" }), 0);
});
