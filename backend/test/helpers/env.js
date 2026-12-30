// test/helpers/env.js
//
// Runs before anything else (setup.js imports it first): ES module imports are
// evaluated in order, and modules like utils/jwt.js read process.env at import time./

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/* ----------------------------- isolated cwd + env ----------------------------- */

const emptyDir = fs.mkdtempSync(path.join(os.tmpdir(), "uz-test-"));
process.chdir(emptyDir); // no .env here

for (const key of Object.keys(process.env)) {
  // never let a developer's shell leak real service credentials into tests
  if (/^(MONGODB_URI|REDIS_URL|SUPABASE_|RAZORPAY_|EMAIL_|RESEND|GOOGLE_|JWT_|COOKIE_|CLIENT_ORIGIN|FRONTEND_URL|COD_FEE|RETURN_WINDOW|TRUST_PROXY)/.test(key)) {
    delete process.env[key];
  }
}

Object.assign(process.env, {
  NODE_ENV: "test",
  JWT_SECRET: "test-access-secret-0123456789abcdef0123456789",
  JWT_REFRESH_SECRET: "test-refresh-secret-fedcba9876543210fedcba98",
  EMAIL_USER: "test@example.com",
  EMAIL_PASS: "re_test_key",
  EMAIL_FROM: "ENDPOINT <test@example.com>",
  SUPABASE_URL: "http://127.0.0.1:9",
  SUPABASE_SERVICE_ROLE_KEY: "test-key",
  RAZORPAY_KEY_ID: "rzp_test_key",
  RAZORPAY_SECRET: "rzp_test_secret",
  RAZORPAY_WEBHOOK_SECRET: "whsec_test",
  CLIENT_ORIGIN_WEB: "https://shop.example.com",
  FRONTEND_URL: "https://shop.example.com",
  CLIENT_ORIGIN_WEB_URL: "https://shop.example.com",
  TRUST_PROXY: "1",
  MONGO_AUTO_INDEX: "true",
});

