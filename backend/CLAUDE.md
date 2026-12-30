# UrbanZoro backend — Project Context

Node/Express + MongoDB (Mongoose) JSON API for the ENDPOINT store. **One backend serves BOTH clients**:
the Expo app (`/Users/ajitkumar/yolo/hmmmmmmm`) and the web site (`/Users/ajitkumar/yolo/UrbanZoro_ui`, Vite + React).
Any API change must keep working for both.

**`main` auto-deploys to production** (GitHub Actions -> AWS SSM -> EC2 -> `pm2 restart ecommerce-api`). Work on a branch,
test, and only merge when approved. Never push or commit unless asked. Never read or print `.env` (secrets; gitignored).

## Running
- Node 22, ES modules (`"type": "module"`), no build step (`npm run build` is a no-op echo; CI only runs `npm ci`).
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
4. Roll back = unset `REDIS_URL` / `MONGO_READ_PREFERENCE` and restart; no code change needed.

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
