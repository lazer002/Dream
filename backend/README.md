git push
   ↓
GitHub Actions
   ↓
CI
   ├─ npm ci
   └─ npm run build
   ↓
AWS OIDC
   ↓
AWS SSM
   ↓
EC2
   ├─ git fetch/reset
   ├─ npm ci
   └─ pm2 restart ecommerce-api
   ↓
✅ Live backend

## Scaling settings (all optional; with none set the API behaves as before)

| Env var | Default | What it does |
|---|---|---|
| `REDIS_URL` | off | Turns on Redis: shared rate limits + cached catalog / dashboard responses. `rediss://` for TLS. If Redis is down the API keeps working (no cache, per-process rate limits). |
| `REDIS_PREFIX` | `urbanzoro` | Key prefix (use if the Redis is shared with another app). |
| `MONGO_READ_PREFERENCE` | `primary` | `secondaryPreferred` sends catalog + dashboard reads to a replica-set secondary (read replica). Never used for carts, orders, payments or checkout stock checks. |
| `MONGO_MAX_POOL` | `50` | MongoDB connections per server instance. |
| `MONGO_AUTO_INDEX` | `true` | Build missing indexes at boot. Set `false` once indexes exist on a big database. |

Cached (Redis, `X-Cache: HIT/MISS` header): `GET /api/products`, `/api/products/:id`, `/api/categories`,
`/api/bundles`, `/api/bundles/:id`, `/api/products/:id/related`, `/api/bundles/:id/related` (30-60 s) and
`GET /api/admin/stats` (60 s). Catalog entries are cleared immediately on any write to a product, bundle,
category or stock (`src/utils/cache.js`); searches (`?q=`) are never cached. Recommended Redis setting:
`maxmemory-policy allkeys-lru`.

`GET /api/health` returns 503 when MongoDB is down and reports `redis: up | down | off`.
On deploy send SIGTERM (`pm2 reload` / `pm2 restart`): the server finishes in-flight requests before exiting.
