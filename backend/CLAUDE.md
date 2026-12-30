# UrbanZoro backend — Project Context

Node/Express + MongoDB (Mongoose) JSON API for the ENDPOINT store. **One backend serves BOTH clients**:
the Expo app (`/Users/ajitkumar/yolo/hmmmmmmm`) and the web site (`/Users/ajitkumar/yolo/UrbanZoro_ui`, Vite + React).
Any API change must keep working for both.

**`main` auto-deploys to production** (GitHub Actions -> AWS SSM -> EC2 -> `pm2 restart ecommerce-api`). Work on a branch,
test, and only merge when approved. Never push or commit unless asked. Never read or print `.env` (secrets; gitignored).

## Running
- Node 22 (needs >= 20.19: mongoose 9; `package.json` "engines", and `deploy-ec2.sh` stops before touching the server if Node is older),
  ES modules (`"type": "module"`), no build step (`npm run build` is a no-op echo). CI runs `npm ci`, `npm test`, then the (no-op) build; deploy only runs if they pass.
- `npm run dev` (nodemon) / `npm start` / `npm run seed`. Port `PORT` (default 4000). Health: `GET /api/health`.
- No test suite and no linter in this repo. Verify with `node --check <file>` and by importing/booting (see "Testing").
- Env is loaded by `src/env.js` (imported FIRST in `server.js`, before anything reads `process.env`).
- Core env names: `MONGODB_URI`, `PORT`, `NODE_ENV`, `TRUST_PROXY`, `CLIENT_ORIGIN_WEB`, `CLIENT_ORIGIN_APP`, `LOCAL_NETWORK`
  (CORS allow-list), `JWT_SECRET`, `JWT_REFRESH_SECRET`, `COOKIE_SAMESITE`, `COOKIE_DOMAIN`, `EMAIL_USER` + `EMAIL_PASS`
  (Resend; the server refuses to start emailing without them), `SUPABASE_*` (image storage), Razorpay keys.
  Scaling env (Redis / read replica / pool): see "Redis & scaling" below.

## Structure (`src/`)
- `server.js` — middleware order: helmet -> CORS -> raw body for `/api/orders/webhook` -> compression -> JSON parser ->
  cookies -> mongo-sanitize -> morgan -> `apiLimiter` -> routes -> 404 -> error handler. Also keep-alive/request timeouts and
  graceful shutdown (SIGTERM/SIGINT: finish requests, close Mongo + Redis).
- `routes/` — one file per area (see table). `models/` — Mongoose schemas. `middleware/` — `auth.js`, `rateLimit.js`,
  `upload.js` (multer, memory storage). `utils/` — `db.js`, `redis.js`, `cache.js`, `readPreference.js`, `session.js`,
  `jwt.js`, `sendEmail.js`/`mailer.js`/`emailTemplates.js`, `inventoryUpdate.js`, `updateOrderStatus.js`, `coupons.js`.
- `.github/workflows/*.yml` + `.github/scripts/deploy-ec2.sh` — CI/CD. Deploy targets: EC2 behind nginx + PM2
  (`api.garrib.com`) and Render (used by the app). Both deploy from `main`; in-memory state is per process.

## Routes
| Mount | File | Notes |
|---|---|---|
| `/api/auth` | auth.js | register/login (password), OTP send/verify (email), refresh, logout, Google, `/me` |
| `/api/products` | products.js | list (filters, paging), `/by-ids`, `/search`, `/:publicId` — list + detail are Redis-cached |
| `/api/search` | search.js | `$text` search + category match |
| `/api/cart` | cart.js | server-side cart for users AND guests (`x-guest-id` header); products + bundles |
| `/api/orders` | orders.js | `/create` (COD or Razorpay), `/webhook` (Razorpay, raw body), `/payment-success`, track, `/mine`, cancel |
| `/api/bundles` | bundles.js | list/detail cached; admin create/update/delete in the same file |
| `/api/wishlist`, `/api/address`, `/api/user`, `/api/returns`, `/api/notifications`, `/api/newsletter`, `/api/contact`, `/api/product-request`, `/api/inventory`, `/api/coupons` | matching files | |
| `/api/admin/*` | adminUsers, adminOrder, adminProduct, adminBundles, adminCoupons, stats, upload | `requireAuth` + `requireAdmin` (role re-checked in the DB) |
| `/api` | public.js | `/categories` (cached), related products/bundles (cached), profile image upload |

## Rules that matter
- **Identity**: Bearer access token (JWT) = user; `x-guest-id` header = guest (validated in `utils/validate.js`). Refresh tokens
  are rotated and stored as `Session` documents; web gets an httpOnly cookie, mobile gets it in the body. Reuse of a rotated
  token revokes all of that user's sessions.
- **Never trust client prices.** Order creation re-reads prices/bundles/stock from the DB and recomputes totals. Shipping is
  `0` (free for all); COD adds a separate handling fee (`codFee`). `Order` model still has a latent `shippingFee` default of 100.
- **Payments**: Razorpay webhook verifies the signature (constant-time), runs in a Mongo **transaction**, checks amount/currency,
  and is idempotent. Do not weaken any of that. Transactions need a replica set (Atlas).
- Input is sanitised (`express-mongo-sanitize`, `escapeRegex`/`searchText`/`guestId` in `utils/validate.js`); keep using them for
  new queries. (`zod` is a dependency but is not used anywhere yet.)
- Logs must not contain PII (morgan drops query strings). `orders.js` still has ~26 `console.log`s — don't add more.
- Emails go through Resend (`sendEmail.js`). Don't `await` an email inside a customer-facing request if the reply doesn't depend
  on it (COD confirmation is sent after the response).

## Redis & scaling (added on branch `scale/redis-read-replica-tuneups`)
**Design: everything is optional and fails open.** No `REDIS_URL` -> behaves exactly as before. Redis down -> requests skip it
instantly (`readyRedis()` returns null) and use MongoDB; rate limits fall back to per-process counting. Redis is only a speed-up,
never a source of truth. Never store anything in Redis that can't be rebuilt from MongoDB.

| Env var | Default | Effect |
|---|---|---|
| `REDIS_URL` | off | `redis://host:6379` (`rediss://` for TLS, e.g. ElastiCache in-transit encryption / Upstash) |
| `REDIS_PREFIX` | `urbanzoro` | key prefix (ioredis `keyPrefix`, applied automatically — don't add it by hand) |
| `MONGO_READ_PREFERENCE` | `primary` | `secondaryPreferred` = read replica for catalog + dashboard reads |
| `MONGO_MAX_POOL` | `50` | Mongo connections per instance |
| `MONGO_AUTO_INDEX` | `true` | build missing indexes at boot; set `false` once they exist on a big DB |

**Files**
- `utils/redis.js` — lazy singleton (`getRedis()`), `readyRedis()` (client only if connected NOW — use this per request),
  `redisStatus()` (`up|down|off`, shown in `/api/health`), `closeRedis()`. 1 s command timeout, 1 retry, backoff reconnect,
  error log at most once a minute.
- `utils/cache.js` — `cacheResponse({ ttl, scope })` Express middleware; `catalogCacheInvalidation` Mongoose plugin;
  `bumpCatalogVersion()`.
- `utils/readPreference.js` — `READ_PREF` constant (`"primary"` unless env says otherwise). Use as `.read(READ_PREF)`.
- `middleware/rateLimit.js` — `RedisRateStore` (INCR + PEXPIRE, one key per limiter per client IP) with an in-memory fallback.

**Response cache** — `router.get("/", cacheResponse({ ttl: 30 }), handler)`; put it BEFORE `optionalAuth`, but AFTER
`requireAuth/requireAdmin` on admin routes. Adds `X-Cache: HIT|MISS`. Only 200 responses are stored. `?q=` searches and URLs
> 512 chars are never cached (unbounded keys). Currently cached: `GET /api/products` (30 s), `/api/products/:publicId` (30 s),
`/api/categories` (60 s), `/api/bundles` + `/:publicId` (30 s), `/api/products/:id/related` + `/api/bundles/:id/related` (60 s),
`GET /api/admin/stats` (60 s, `scope: "ttl"`).
- **Only cache responses identical for every visitor.** Anything per-user/guest (cart, wishlist, orders, `/me`, prices that depend
  on a coupon...) must NOT use it.
- `scope: "catalog"` (default) keys include a version number (`catalog:version`); `scope: "ttl"` expires by time only.
- Keys: `urbanzoro:catalog:version`, `urbanzoro:resp:catalog:<version>:<sha1(url)>`, `urbanzoro:resp:ttl:0:<sha1(url)>`,
  `urbanzoro:rl:<n>:<ip>`.

**Invalidation** — `Product`, `Bundle`, `Category`, `Inventory` schemas use `schema.plugin(catalogCacheInvalidation)`, which bumps
the version after every save / insertMany / update* / replace / delete* / findOneAnd* (any route, scripts, order stock updates,
transactions). So a new catalog model or a raw `collection.*` / `bulkWrite` write needs the plugin / a manual
`bumpCatalogVersion()`. Safety net: TTL (30–60 s). After a Redis outage, entries cached before it can live out their TTL.

**Rate limiter gotcha** — each limiter's Redis key uses its creation order (`rl:0`, `rl:1`, ...) in `rateLimit.js`.
Add new limiters at the END of the file; inserting in the middle shifts counters (harmless but resets limits once).

**Read replica** — Atlas replica sets already have secondaries; no extra infra. `READ_PREF` is used ONLY on: product list/detail
(+ category lookup, inventory join), categories, bundles list/detail, related, and the admin dashboard aggregations (`orderAgg` in
`stats.js`). **Never** use it for cart, orders, payments/webhook, stock checks at checkout, coupons usage, auth/sessions, or
anything read right after a write (replication lag).

**Other tuneups on that branch**: compound indexes (`Product {published,active,createdAt}` and `{published,active,category,createdAt}`,
`Bundle {published,active,createdAt}`, `Order {userId,createdAt}` and `{guestId,createdAt}`), `/orders/mine` sorted in the DB and
capped at 200, gzip compression, `keepAliveTimeout` 65 s / `headersTimeout` 66 s / `requestTimeout` 120 s, `/api/health` returns
503 if Mongo is down, graceful SIGTERM shutdown, Mongo `serverSelectionTimeoutMS` 10 s.

**Setting up Redis (ops)**
1. Create Redis: AWS ElastiCache (same VPC/region `ap-south-1` as the EC2; allow the EC2 security group on 6379) or Upstash / Redis
   Cloud for Render. 1 small node is enough; set parameter `maxmemory-policy allkeys-lru`.
2. Set `REDIS_URL` (and optionally `MONGO_READ_PREFERENCE=secondaryPreferred`) in the server env (EC2 `.env`, Render env vars), then
   restart. First boot after deploy builds the new indexes in the background.
3. Verify: `curl -i https://<api>/api/products?limit=5` twice -> `X-Cache: MISS` then `HIT`; `/api/health` -> `"redis":"up"`.
   Edit a product in admin -> next list call is a `MISS` again.
4. Roll back = unset `REDIS_URL` / `MONGO_READ_PREFERENCE` and restart; no codes change needed.

**Testing without real infra** (what was done): `ioredis-mock` + `mongodb-memory-server` (`MongoMemoryReplSet`, needed for
transactions) installed in a scratch folder, NOT in this repo. Checks that exist as a recipe: cache HIT/MISS, no caching of 404 /
`?q=`, version bump clears lists but not `scope:"ttl"`, limiter 429 after N, store errors don't 500, plugin bumps on every write
type incl. inside a transaction, reads don't bump, server boots with Redis off and with an unreachable `REDIS_URL` (requests ~4 ms).
Not yet run against a real Redis server.

## Known gaps / next steps (not done)
- N+1 queries in `orders.js` `/create` (per-item `findOne`) and in cart `populateCartItem`; left alone because it is payment code.
- No job queue: emails/push still run in-process (BullMQ on the same Redis is the natural next step).
- Product/bundle `?q=` search uses unindexed `$regex` (the `/api/search` route uses a `$text` index). Consider Atlas Search.
- Admin stats run ~14 aggregations over all orders (now cached + secondary); a daily roll-up collection would be better long term.
- Admin uploads buffer up to 10 x 8 MB in memory; prefer signed direct-to-Supabase uploads.
- Deploy script uses `pm2 restart` (fine with graceful shutdown); true zero-downtime needs PM2 cluster mode + `pm2 reload` and 2+
  instances behind a load balancer (rate limits are already shared via Redis, sessions are in Mongo/JWT, so the app is stateless).
- Two deploy targets (EC2 + Render) — pick one long term.
- `JWT_SECRET` / `JWT_REFRESH_SECRET` printed a "shorter than 32 characters" warning in the local env — check production values.

## Tests (added 2026-12-29)
- `npm test` runs ~120 tests in about 30 s (node:test, no extra runner). They start the REAL Express app (`src/app.js`) against an
  in-memory MongoDB replica set (`mongodb-memory-server`), so nothing touches a real database, `.env`, Razorpay, Resend or Supabase
  (`test/helpers/env.js` moves to an empty cwd and sets fake secrets; `fetch` and `axios` are stubbed in `test/helpers/setup.js`).
- `src/server.js` only loads `.env`, connects to MongoDB and listens; the app itself lives in `src/app.js` (tests import that).
- `test/api-surface.test.js` fails if any route or mount point is added, removed or renamed (regenerate
  `test/fixtures/api-surface.json` when that is intended).
- First run downloads a mongod binary unless `~/.cache/mongodb-binaries` already has one.
- Mongoose 9 (upgraded 2026-12-29 to clear the critical mongodb-driver advisories): `pre` hooks must NOT take or call `next`
  (throw / return instead); use `returnDocument: "after"` (not `new: true`) on `findOneAndUpdate`-style calls: `new` logs a deprecation
  warning on every call.

## Cart integrity (2026-12-29)
- `models/Cart.js`: four UNIQUE partial indexes (one line per owner+product+size, one per owner+prebuilt bundle; custom bundles are
  not unique). Partial filters may only use `$exists:true`, `$type`, `$eq`, ranges: `$ne: null` is refused by MongoDB (that is why
  the old ones never built).
- Because of them, two requests creating the same line get error 11000. `routes/cart.js` `/add` and `/addbundle` retry (compare-and-set
  on the quantity via `setQuantityIfUnchanged`, `ADD_ATTEMPTS`), `/merge` adds to the line that won (`addToExistingLine`). Never `save()`
  a quantity you read earlier on those paths: that loses a concurrent add.
- Guest cart lines expire 30 days after their last change (TTL index on `updatedAt`, only where `guestId` is a string).
  `GUEST_CART_TTL_SECONDS` in the model. Signed-in carts never expire.
- If duplicate lines already exist in the database the unique index cannot be built (boot only logs the error and carries on without
  it). Run `node src/scripts/dedupe-carts.js` (dry run) then `--apply` on the server, then restart the API (indexes build at boot).
  Tests: `test/cart-integrity.test.js` (the TTL test uses `ttlMonitorSleepSecs=1`, set in `test/helpers/setup.js`).

## Clients and the server must show the same money / links (2026-12-29)
- COD fee: `utils/fees.js` `codFeeAmount()` (env `COD_FEE`, default 0) is what `/orders/create` charges AND what `GET /api/cart`
  returns as `codFee`; web and app read it from the cart response instead of hard-coding an amount.
- Tracking links in emails (`/trackorder?email=&orderNumber=&token=`) carry an HMAC token (`utils/trackToken.js`), so a guest can
  open them on ANY device. Without the token a guest order opens only from the browser that placed it (guest id).
- Customer-facing return responses (`publicReturn`) drop `guestId` and every `statusHistory[].by` (internal user / admin ids).
  Return items keep the order item's photo in `image`.

## Admin: email log, resend, customers, emails to customers (added 2026-12-30)
- Every send goes through `utils/sendEmail.js`, which writes an `EmailLog` row (sent / failed + error / queued). Pass
  `meta` (see `orderEmailMeta` in `utils/emailLog.js`) so the row knows what it was. Sign-in codes are logged without the code.
  Rows expire after 180 days. Order emails are NOT stored as HTML: resend rebuilds them from the order as it is now.
- `routes/adminEmails.js` (`/api/admin/emails`): list + stats, `/resend` (same email, or as another status), `/order` (send any status
  email for an order), `/campaign` (+ `/campaign/test`, `/campaigns`). A retry of a *failed* row fixes that row; a resend of a sent email
  is a new row (`resendOf`).
- Campaigns (`utils/campaigns.js`): rows are created `queued`, then sent one by one in the background (`EMAIL_CAMPAIGN_DELAY_MS`,
  default 600 ms for the provider's rate limit); `resumeCampaigns()` on boot continues interrupted ones. Max 2000 recipients each.
  "marketing" campaigns skip unsubscribed addresses and carry a signed unsubscribe link (`utils/unsubscribeToken.js`,
  `POST /api/newsletter/optout`) + `List-Unsubscribe` header; "service" notices go to everyone listed.
- `routes/adminCustomers.js` + `utils/customers.js`: accounts + guest buyers (from orders) + newsletter subscribers merged in memory
  (each source capped at 20000).
