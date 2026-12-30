// test/helpers/setup.js
//
// Import this FIRST in every test file. It builds an isolated world:
//   - env: fake secrets, no real .env is read (cwd moves to an empty folder first,
//     because several modules call dotenv.config() which reads ./.env)
//   - network: globalThis.fetch is replaced; only loopback calls go through, anything
//     else (Resend emails...) is recorded in `outbox` and answered with a fake 200.
//     axios (Razorpay) is stubbed in `razorpay` below.
//   - database: an in-memory MongoDB replica set (transactions work), never a real DB
//   - the real Express app on a random port
//
// Usage:  const t = await import("./helpers/setup.js");  (or static import, top-level await works)

import "./env.js";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";

/* ---------------------------------- network ---------------------------------- */

const realFetch = globalThis.fetch;

/** Every outbound (non-loopback) HTTP request the app tried to make, e.g. emails. */
export const outbox = [];

globalThis.fetch = async (input, init) => {
  const url = typeof input === "string" ? input : input?.url || String(input);

  if (/^https?:\/\/(127\.0\.0\.1|localhost)(:|\/)/.test(url)) return realFetch(input, init);

  let body = init?.body;
  try {
    body = typeof body === "string" ? JSON.parse(body) : body;
  } catch {
    /* keep raw */
  }
  outbox.push({ url, body });

  return new Response(JSON.stringify({ id: `fake_${outbox.length}` }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
};

/** Emails the app tried to send (Resend payloads). */
export const emails = () => outbox.filter((o) => /resend\.com/.test(o.url)).map((o) => o.body);

/* ---------------------------------- razorpay --------------------------------- */

import axios from "axios";

/** Calls the app made to api.razorpay.com. Tests can override `razorpay.payment`. */
export const razorpay = {
  calls: [],
  /** what GET /payments/:id returns (used by /payment-success) */
  payment: null,
  refundFails: false,
  reset() {
    this.calls = [];
    this.payment = null;
    this.refundFails = false;
  },
};

axios.post = async (url, data) => {
  razorpay.calls.push({ method: "POST", url, data });

  if (/\/v1\/orders$/.test(url)) {
    return { data: { id: `order_${crypto.randomBytes(6).toString("hex")}` } };
  }

  if (/\/refund$/.test(url)) {
    if (razorpay.refundFails) {
      const err = new Error("refund failed");
      err.response = { data: { error: { description: "refund failed" } } };
      throw err;
    }
    return { data: { id: `rfnd_${crypto.randomBytes(4).toString("hex")}` } };
  }

  throw new Error(`Unexpected axios.post in tests: ${url}`);
};

axios.get = async (url) => {
  razorpay.calls.push({ method: "GET", url });

  if (/\/v1\/payments\//.test(url) && razorpay.payment) return { data: razorpay.payment };

  throw new Error(`Unexpected axios.get in tests: ${url}`);
};

/* ---------------------------------- database --------------------------------- */

import mongoose from "mongoose";
import { MongoMemoryReplSet } from "mongodb-memory-server";

// Reuse the mongod binary an earlier run downloaded (works offline); otherwise the
// library downloads this version once.
const cachedBinary = path.join(os.homedir(), ".cache", "mongodb-binaries", "mongod-arm64-darwin-7.0.24");

if (!process.env.MONGOMS_SYSTEM_BINARY && fs.existsSync(cachedBinary)) {
  process.env.MONGOMS_SYSTEM_BINARY = cachedBinary;
}

process.env.MONGOMS_VERSION ||= "7.0.24";

// ttlMonitorSleepSecs=1: MongoDB sweeps expired (TTL) documents every second instead of every minute,
// so the guest-cart expiry test can watch a real deletion.
const replSet = await MongoMemoryReplSet.create({
  replSet: { count: 1, args: ["--setParameter", "ttlMonitorSleepSecs=1"] },
});
const uri = replSet.getUri("uztest");

if (!/^mongodb:\/\/127\.0\.0\.1:/.test(uri)) throw new Error("Tests must only use the in-memory database");

process.env.MONGODB_URI = uri;
mongoose.set("strictQuery", true);
await mongoose.connect(uri, { autoIndex: true });

/* ------------------------------------ app ------------------------------------ */

import http from "node:http";

const { default: app } = await import("../../src/app.js");

// Build every index now (text search, unique keys) so tests never race the index build.
// A model whose index cannot be built is recorded (production only logs that) and a test asserts the list is empty.
export const indexErrors = [];
await Promise.all(
  Object.values(mongoose.models).map((model) =>
    model.init().catch((err) => indexErrors.push(`${model.modelName}: ${err.message.split("\n")[0]}`)),
  ),
);

const server = http.createServer(app);
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${server.address().port}`;

let ipCounter = 1;

/** A fresh fake client IP, so per-IP rate limits of one test never affect another. */
export const freshIp = () => {
  ipCounter += 1;
  return `10.${(ipCounter >> 16) & 255}.${(ipCounter >> 8) & 255}.${ipCounter & 255}`;
};

/**
 * Call the API like a client would.
 * opts: { body, token, guest, ip, origin, headers, raw }
 *  - `guest`  sets x-guest-id
 *  - `origin` sets the Origin header (a browser); omit it to act like the mobile app
 */
export async function api(method, route, opts = {}) {
  const headers = {
    "x-forwarded-for": opts.ip || freshIp(),
    ...(opts.body !== undefined && !opts.raw ? { "content-type": "application/json" } : {}),
    ...(opts.token ? { authorization: `Bearer ${opts.token}` } : {}),
    ...(opts.guest ? { "x-guest-id": opts.guest } : {}),
    ...(opts.origin ? { origin: opts.origin } : {}),
    ...(opts.cookie ? { cookie: opts.cookie } : {}),
    ...(opts.headers || {}),
  };

  const res = await realFetch(base + route, {
    method,
    headers,
    body: opts.body === undefined ? undefined : opts.raw ? opts.body : JSON.stringify(opts.body),
  });

  const text = await res.text();
  let json = null;

  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    /* not JSON */
  }

  const setCookie = res.headers.getSetCookie?.() || [];

  return { status: res.status, json, text, headers: res.headers, setCookie };
}

/* -------------------------------- model + utils ------------------------------- */

import { User } from "../../src/models/User.js";
import { Product } from "../../src/models/Product.js";
import { Inventory } from "../../src/models/Inventory.js";
import { Category } from "../../src/models/Category.js";
import { Order } from "../../src/models/Order.js";
import { Payment } from "../../src/models/Payment.js";
import { Coupon } from "../../src/models/Coupon.js";
import { OTP } from "../../src/models/Otp.js";
import { Session } from "../../src/models/Session.js";
import { Return } from "../../src/models/Return.js";
import { signAccessToken } from "../../src/utils/jwt.js";
import bcrypt from "bcryptjs";

export { mongoose, User, Product, Inventory, Category, Order, Payment, Coupon, OTP, Session, Return };

let seq = 0;
const uniq = () => `${Date.now().toString(36)}${(seq += 1)}`;

export const randomGuest = () => crypto.randomUUID();

let defaultCategory = null;

export async function makeCategory(name = `Cat ${uniq()}`) {
  return Category.create({ name, slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-") });
}

/** A product with inventory. stock = { M: 5 }; price in rupees. */
export async function makeProduct({
  title = `Tee ${uniq()}`,
  price = 500,
  oldPrice,
  stock = { M: 5, L: 5 },
  active = true,
  published = true,
  trackInventory = true,
} = {}) {
  defaultCategory ||= await makeCategory();

  const product = await Product.create({
    title,
    price,
    oldPrice,
    images: ["https://img.example.com/a.jpg"],
    sizes: Object.keys(stock).map((name) => ({ name, active: true })),
    category: defaultCategory._id,
    active,
    published,
  });

  const inventory = await Inventory.create({
    product: product._id,
    sku: product.sku,
    stock,
    trackInventory,
  });

  return { product, inventory };
}

export async function makeUser({
  email = `user${uniq()}@example.com`,
  password = "Passw0rd!x",
  verified = true,
  role = "user",
  name = "Test User",
} = {}) {
  const user = await User.create({
    email,
    name,
    role,
    isVerified: verified,
    provider: "local",
    passwordHash: password ? await User.hashPassword(password) : undefined,
  });

  return { user, password, token: tokenFor(user) };
}

export const tokenFor = (user) =>
  signAccessToken({ id: String(user._id), role: user.role, email: user.email, name: user.name });

export const makeAdmin = () => makeUser({ role: "admin" });

/** Make the next OTP for `email` equal `code` (the real code is only in the email). */
export async function setOtp(email, code = "123456") {
  await OTP.deleteMany({ email });
  return OTP.create({
    email,
    otpHash: await bcrypt.hash(code, 4),
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
  });
}

export const address = (over = {}) => ({
  firstName: "Asha",
  lastName: "Rao",
  address: "12 MG Road",
  apartment: "",
  city: "Bengaluru",
  state: "KA",
  zip: "560001",
  country: "India",
  phone: "9999999999",
  ...over,
});

/** Body for POST /api/orders/create with one product line. */
export const orderBody = (product, over = {}) => ({
  items: [{ productId: product.publicId, quantity: 1, variant: "M" }],
  paymentMethod: "cod",
  shippingAddress: address(),
  contactEmail: "buyer@example.com",
  ...over,
});

export async function wipeDatabase() {
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
  outbox.length = 0;
  razorpay.reset();
}

export async function stopAll() {
  await new Promise((resolve) => server.close(resolve));
  await mongoose.disconnect();
  await replSet.stop();
}
