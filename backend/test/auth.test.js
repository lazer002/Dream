import { api, makeUser, makeAdmin, setOtp, wipeDatabase, stopAll, User, Session, OTP, outbox, emails } from "./helpers/setup.js";
import { test, after, beforeEach } from "node:test";
import assert from "node:assert/strict";

after(stopAll);
beforeEach(wipeDatabase);

const WEB = "https://shop.example.com";
const cookieValue = (setCookie, name) => {
  const hit = setCookie.find((c) => c.startsWith(`${name}=`));
  return hit ? hit.split(";")[0] : null;
};

/* ------------------------------- register / login ------------------------------ */

test("register creates an account and a session (app gets the refresh token in the body)", async () => {
  const res = await api("POST", "/api/auth/register", {
    body: { name: "Asha", email: "Asha@Example.com", password: "Passw0rd!x" },
  });

  assert.equal(res.status, 200);
  assert.equal(res.json.user.email, "asha@example.com");
  assert.ok(res.json.accessToken);
  assert.ok(res.json.refreshToken, "mobile client gets the refresh token in the body");
  assert.equal(res.json.user.isVerified, false);
  assert.ok(!("passwordHash" in res.json.user));
});

test("register from a browser: refresh token only in an httpOnly cookie", async () => {
  const res = await api("POST", "/api/auth/register", {
    origin: WEB,
    body: { name: "Asha", email: "web@example.com", password: "Passw0rd!x" },
  });

  assert.equal(res.status, 200);
  assert.ok(res.json.accessToken);
  assert.equal(res.json.refreshToken, undefined);

  const cookie = res.setCookie.find((c) => c.startsWith("refreshToken="));
  assert.ok(cookie, "refresh cookie is set");
  assert.match(cookie, /HttpOnly/i);
});

test("a browser cannot get the refresh token in the body by sending x-platform: mobile", async () => {
  await makeUser({ email: "x@example.com", password: "Passw0rd!x" });
  const res = await api("POST", "/api/auth/login", {
    origin: WEB,
    headers: { "x-platform": "mobile" },
    body: { email: "x@example.com", password: "Passw0rd!x" },
  });

  assert.equal(res.status, 200);
  assert.equal(res.json.refreshToken, undefined);
  assert.ok(res.setCookie.some((c) => c.startsWith("refreshToken=")));
});

test("register validates input and refuses duplicates", async () => {
  const bad = [
    { email: "a@b.com", password: "Passw0rd!x" },
    { name: "A", email: "not-an-email", password: "Passw0rd!x" },
    { name: "A", email: "a@b.com", password: "short" },
    { name: "A", email: "a@b.com", password: "x".repeat(129) },
    { name: "A", email: { $ne: "" }, password: "Passw0rd!x" },
    { name: "A", email: "a@b.com", password: { $ne: "" } },
  ];

  for (const body of bad) {
    const res = await api("POST", "/api/auth/register", { body });
    assert.equal(res.status, 400, JSON.stringify(body));
  }

  await makeUser({ email: "dup@example.com" });
  const dup = await api("POST", "/api/auth/register", {
    body: { name: "A", email: "dup@example.com", password: "Passw0rd!x" },
  });
  assert.equal(dup.status, 409);
});

test("login: right password works, wrong/unknown/injection do not", async () => {
  await makeUser({ email: "ok@example.com", password: "Passw0rd!x" });

  const ok = await api("POST", "/api/auth/login", { body: { email: "ok@example.com", password: "Passw0rd!x" } });
  assert.equal(ok.status, 200);
  assert.ok(ok.json.accessToken);

  for (const body of [
    { email: "ok@example.com", password: "wrong-password" },
    { email: "nobody@example.com", password: "Passw0rd!x" },
    { email: "ok@example.com", password: { $ne: "" } },
    { email: { $ne: "" }, password: "Passw0rd!x" },
    { email: "ok@example.com" },
    {},
  ]) {
    const res = await api("POST", "/api/auth/login", { body });
    assert.equal(res.status, 401, JSON.stringify(body));
    assert.equal(res.json.error, "Invalid credentials");
  }
});

test("login: a suspended account is refused", async () => {
  const { user } = await makeUser({ email: "sus@example.com" });
  await User.updateOne({ _id: user._id }, { status: "suspended" });

  const res = await api("POST", "/api/auth/login", { body: { email: "sus@example.com", password: "Passw0rd!x" } });
  assert.equal(res.status, 403);
});

test("the access token works on /me and carries no password hash", async () => {
  const { token } = await makeUser({ email: "me@example.com" });
  const res = await api("GET", "/api/auth/me", { token });

  assert.equal(res.status, 200);
  assert.equal(res.json.user.email, "me@example.com");
  assert.ok(!("passwordHash" in res.json.user));

  assert.equal((await api("GET", "/api/auth/me")).status, 401);
  assert.equal((await api("GET", "/api/auth/me", { token: "garbage" })).status, 401);
});

/* ---------------------------------- sessions ---------------------------------- */

test("refresh rotates the token; reusing the old one revokes every session", async () => {
  await makeUser({ email: "r@example.com", password: "Passw0rd!x" });
  const login = await api("POST", "/api/auth/login", { body: { email: "r@example.com", password: "Passw0rd!x" } });
  const first = login.json.refreshToken;

  const r1 = await api("POST", "/api/auth/refresh", { body: { refreshToken: first } });
  assert.equal(r1.status, 200);
  assert.ok(r1.json.accessToken);
  assert.ok(r1.json.refreshToken && r1.json.refreshToken !== first);

  // age the rotated session past the 30 s grace window
  await Session.updateMany({ revokedAt: { $ne: null } }, { revokedAt: new Date(Date.now() - 120000) });

  const reuse = await api("POST", "/api/auth/refresh", { body: { refreshToken: first } });
  assert.equal(reuse.status, 401, "re-using an old refresh token is treated as theft");

  const afterTheft = await api("POST", "/api/auth/refresh", { body: { refreshToken: r1.json.refreshToken } });
  assert.equal(afterTheft.status, 401, "the newer token is revoked too");
});

test("replaying a logged-out token is refused but does not log the owner out elsewhere", async () => {
  await makeUser({ email: "keepme@example.com", password: "Passw0rd!x" });
  const a = await api("POST", "/api/auth/login", { body: { email: "keepme@example.com", password: "Passw0rd!x" } });
  const b = await api("POST", "/api/auth/login", { body: { email: "keepme@example.com", password: "Passw0rd!x" } });

  await api("POST", "/api/auth/logout", { body: { refreshToken: a.json.refreshToken } });

  assert.equal((await api("POST", "/api/auth/refresh", { body: { refreshToken: a.json.refreshToken } })).status, 401);
  assert.equal((await api("POST", "/api/auth/refresh", { body: { refreshToken: b.json.refreshToken } })).status, 200, "other device stays logged in");
});

test("logout revokes the session", async () => {
  await makeUser({ email: "l@example.com", password: "Passw0rd!x" });
  const login = await api("POST", "/api/auth/login", { body: { email: "l@example.com", password: "Passw0rd!x" } });
  const token = login.json.refreshToken;

  assert.equal((await api("POST", "/api/auth/logout", { body: { refreshToken: token } })).status, 200);
  assert.equal((await api("POST", "/api/auth/refresh", { body: { refreshToken: token } })).status, 401);
});

test("refresh refuses garbage, an access token and a token without a session id", async () => {
  const { user, token } = await makeUser({ email: "g@example.com" });
  const jwt = (await import("jsonwebtoken")).default;
  const legacy = jwt.sign({ id: String(user._id) }, process.env.JWT_REFRESH_SECRET, { algorithm: "HS256", expiresIn: "1d" });

  for (const refreshToken of ["garbage", token, legacy, "", undefined]) {
    const res = await api("POST", "/api/auth/refresh", { body: { refreshToken } });
    assert.equal(res.status, 401, String(refreshToken).slice(0, 20));
  }
});

test("refresh works from the browser cookie", async () => {
  await makeUser({ email: "c@example.com", password: "Passw0rd!x" });
  const login = await api("POST", "/api/auth/login", {
    origin: WEB,
    body: { email: "c@example.com", password: "Passw0rd!x" },
  });

  const cookie = cookieValue(login.setCookie, "refreshToken");
  const res = await api("POST", "/api/auth/refresh", { origin: WEB, cookie, body: {} });

  assert.equal(res.status, 200);
  assert.ok(res.json.accessToken);
});

/* ------------------------------------- OTP ------------------------------------- */

test("otp/send emails a code and never reveals whether the account exists", async () => {
  await makeUser({ email: "known@example.com" });

  const a = await api("POST", "/api/auth/otp/send", { body: { email: "known@example.com" } });
  const b = await api("POST", "/api/auth/otp/send", { body: { email: "unknown@example.com" } });

  assert.equal(a.status, 200);
  assert.deepEqual(a.json, b.json);
  assert.equal(emails().length, 2);
  assert.equal((await api("POST", "/api/auth/otp/send", { body: { email: "bad" } })).status, 400);
});

test("otp/send: 30 s gap between codes and a cap per window", async () => {
  const first = await api("POST", "/api/auth/otp/send", { body: { email: "gap@example.com" } });
  assert.equal(first.status, 200);

  const second = await api("POST", "/api/auth/otp/send", { body: { email: "gap@example.com" } });
  assert.equal(second.status, 429);

  await OTP.deleteMany({});
  for (let i = 0; i < 5; i += 1) {
    await OTP.create({ email: "cap@example.com", otpHash: "x", expiresAt: new Date(Date.now() + 60000), createdAt: new Date(Date.now() - 60000 - i * 1000) });
  }
  const capped = await api("POST", "/api/auth/otp/send", { body: { email: "cap@example.com" } });
  assert.equal(capped.status, 429);
});

test("otp/verify: a correct code creates a verified account and a session, once only", async () => {
  await setOtp("new@example.com", "123456");

  const res = await api("POST", "/api/auth/otp/verify", { body: { email: "new@example.com", otp: "123456" } });
  assert.equal(res.status, 200);
  assert.equal(res.json.user.isVerified, true);
  assert.ok(res.json.accessToken);

  const again = await api("POST", "/api/auth/otp/verify", { body: { email: "new@example.com", otp: "123456" } });
  assert.equal(again.status, 401, "a code is single use");
});

test("otp/verify: wrong codes are counted and the code dies after 5 wrong guesses", async () => {
  await setOtp("guess@example.com", "123456");

  for (let i = 0; i < 5; i += 1) {
    const res = await api("POST", "/api/auth/otp/verify", { body: { email: "guess@example.com", otp: "000000" } });
    assert.equal(res.status, 401);
  }

  const sixth = await api("POST", "/api/auth/otp/verify", { body: { email: "guess@example.com", otp: "123456" } });
  assert.equal(sixth.status, 429, "even the right code is refused after 5 wrong guesses");
});

test("otp/verify: parallel guesses cannot exceed the attempt limit", async () => {
  await setOtp("race@example.com", "123456");

  const results = await Promise.all(
    Array.from({ length: 12 }, () => api("POST", "/api/auth/otp/verify", { body: { email: "race@example.com", otp: "000000" } })),
  );

  const wrong = results.filter((r) => r.json?.error === "Invalid OTP").length;
  assert.ok(wrong <= 5, `at most 5 guesses may be evaluated, got ${wrong}`);
  assert.ok(results.some((r) => r.status === 429));
});

test("otp/verify: expired code and bad input", async () => {
  await OTP.create({
    email: "old@example.com",
    otpHash: "x",
    expiresAt: new Date(Date.now() - 1000),
  });
  assert.equal((await api("POST", "/api/auth/otp/verify", { body: { email: "old@example.com", otp: "123456" } })).status, 401);

  for (const body of [{ email: "a@b.com" }, { email: "a@b.com", otp: "abc" }, { email: "a@b.com", otp: { $ne: "" } }, { otp: "123456" }]) {
    assert.equal((await api("POST", "/api/auth/otp/verify", { body })).status, 400, JSON.stringify(body));
  }
});

/* --------------------------- pre-account hijacking fix -------------------------- */

test("PRE-HIJACK: attacker registers the victim's email first; the owner's OTP login evicts the attacker", async () => {
  // attacker signs up with the victim's address and a password they know
  const reg = await api("POST", "/api/auth/register", {
    body: { name: "Mallory", email: "victim@example.com", password: "AttackerPass1" },
  });
  assert.equal(reg.status, 200);
  const attackerRefresh = reg.json.refreshToken;

  // the real owner proves the email with an OTP
  await setOtp("victim@example.com", "654321");
  const owner = await api("POST", "/api/auth/otp/verify", { body: { email: "victim@example.com", otp: "654321" } });
  assert.equal(owner.status, 200);
  assert.equal(owner.json.user.isVerified, true);

  // the attacker's password no longer works...
  const pw = await api("POST", "/api/auth/login", { body: { email: "victim@example.com", password: "AttackerPass1" } });
  assert.equal(pw.status, 401);

  // ...and the attacker's old session is dead
  const refresh = await api("POST", "/api/auth/refresh", { body: { refreshToken: attackerRefresh } });
  assert.equal(refresh.status, 401);

  // the owner's new session works
  const ok = await api("POST", "/api/auth/refresh", { body: { refreshToken: owner.json.refreshToken } });
  assert.equal(ok.status, 200);
});

test("verified accounts keep their password when they log in by OTP", async () => {
  await makeUser({ email: "keep@example.com", password: "Passw0rd!x", verified: true });
  await setOtp("keep@example.com", "111222");
  assert.equal((await api("POST", "/api/auth/otp/verify", { body: { email: "keep@example.com", otp: "111222" } })).status, 200);

  const pw = await api("POST", "/api/auth/login", { body: { email: "keep@example.com", password: "Passw0rd!x" } });
  assert.equal(pw.status, 200);
});

/* ----------------------------- change password / roles ----------------------------- */

test("change-password needs the current password and ends other sessions", async () => {
  await makeUser({ email: "cp@example.com", password: "OldPassw0rd!" });
  const login = await api("POST", "/api/auth/login", { body: { email: "cp@example.com", password: "OldPassw0rd!" } });
  const token = login.json.accessToken;
  const body = { newPassword: "NewPassw0rd!", confirmPassword: "NewPassw0rd!" };

  assert.equal((await api("POST", "/api/auth/change-password", { token, body })).status, 400, "missing current password");
  assert.equal((await api("POST", "/api/auth/change-password", { token, body: { ...body, currentPassword: "nope" } })).status, 401);
  assert.equal((await api("POST", "/api/auth/change-password", { token, body: { ...body, confirmPassword: "x" , currentPassword: "OldPassw0rd!" } })).status, 400);

  const ok = await api("POST", "/api/auth/change-password", { token, body: { ...body, currentPassword: "OldPassw0rd!" } });
  assert.equal(ok.status, 200);

  assert.equal((await api("POST", "/api/auth/refresh", { body: { refreshToken: login.json.refreshToken } })).status, 401);
  assert.equal((await api("POST", "/api/auth/login", { body: { email: "cp@example.com", password: "NewPassw0rd!" } })).status, 200);
});

test("a normal user cannot make themselves admin through /user/update", async () => {
  const { user, token } = await makeUser({ email: "esc@example.com" });

  await api("PUT", "/api/user/update", {
    token,
    body: { name: "Hacker", role: "admin", status: "active", isVerified: true, email: "admin@example.com", passwordHash: "x" },
  });

  const fresh = await User.findById(user._id);
  assert.equal(fresh.role, "user");
  assert.equal(fresh.email, "esc@example.com");
});

test("admin routes: 401 without a token, 403 for users, allowed for active admins only", async () => {
  const { token: userToken } = await makeUser();
  const { user: admin, token: adminToken } = await makeAdmin();

  assert.equal((await api("GET", "/api/admin/orders")).status, 401);
  assert.equal((await api("GET", "/api/admin/orders", { token: userToken })).status, 403);
  assert.equal((await api("GET", "/api/admin/orders", { token: adminToken })).status, 200);

  // a demoted admin loses access immediately even with an old token
  await User.updateOne({ _id: admin._id }, { role: "user" });
  assert.equal((await api("GET", "/api/admin/orders", { token: adminToken })).status, 403);

  // a suspended admin too
  await User.updateOne({ _id: admin._id }, { role: "admin", status: "suspended" });
  assert.equal((await api("GET", "/api/admin/orders", { token: adminToken })).status, 403);
});

test("every admin write endpoint refuses anonymous and non-admin callers", async () => {
  const { token } = await makeUser();
  const targets = [
    ["POST", "/api/admin/products"],
    ["PUT", "/api/admin/products/507f1f77bcf86cd799439011"],
    ["DELETE", "/api/admin/products/507f1f77bcf86cd799439011"],
    ["POST", "/api/admin/bundles"],
    ["PUT", "/api/admin/bundles/abc"],
    ["DELETE", "/api/admin/bundles/abc"],
    ["POST", "/api/admin/coupons"],
    ["DELETE", "/api/admin/coupons/507f1f77bcf86cd799439011"],
    ["PATCH", "/api/admin/orders/507f1f77bcf86cd799439011"],
    ["POST", "/api/inventory"],
    ["PATCH", "/api/admin/507f1f77bcf86cd799439011"],
    ["DELETE", "/api/admin/507f1f77bcf86cd799439011"],
    ["POST", "/api/bundles"],
    ["PATCH", "/api/returns/507f1f77bcf86cd799439011/status"],
    ["GET", "/api/admin/stats"],
    ["GET", "/api/newsletter"],
    ["GET", "/api/contact"],
  ];

  for (const [method, route] of targets) {
    const body = method === "GET" ? undefined : {};
    const anon = await api(method, route, { body });
    const user = await api(method, route, { token, body });
    assert.ok([401, 403, 404].includes(anon.status) && anon.status !== 200, `${method} ${route} anon -> ${anon.status}`);
    assert.ok([403, 404].includes(user.status), `${method} ${route} user -> ${user.status}`);
    assert.notEqual(anon.status, 404, `${method} ${route} should exist and demand auth`);
  }
});

test("invalid JSON is a 400, not a crash", async () => {
  const res = await api("POST", "/api/auth/login", { body: "{bad json", raw: true, headers: { "content-type": "application/json" } });
  assert.equal(res.status, 400);
  assert.deepEqual(res.json, { error: "Invalid JSON" });
});
