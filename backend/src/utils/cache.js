// utils/cache.js
//
// Redis response cache for public, user-independent GET endpoints (products, categories, bundles) and the admin
// dashboard. Everything here fails open: if Redis is off or errors, the request just runs normally.
//
// Invalidation: all catalog keys include a version number. Any write to Product / Bundle / Category / Inventory
// (see catalogCacheInvalidation below) increments it, so the next request misses and refills with fresh data.
// The TTL is the safety net: even if a write were missed, data is at most `ttl` seconds old.

import crypto from "crypto";
import { readyRedis } from "./redis.js";

const VERSION_KEY = "catalog:version";

/* -------------------------------------------------------------------------- */
/*                                  VERSIONING                                */
/* -------------------------------------------------------------------------- */

async function catalogVersion(redis) {
  return (await redis.get(VERSION_KEY)) || "0";
}

/** Called after any catalog write. Never throws, never blocks the write. */
export async function bumpCatalogVersion() {
  const redis = readyRedis();

  if (!redis) return;

  try {
    await redis.incr(VERSION_KEY);
  } catch {
    // Redis down: entries expire on their own within the TTL
  }
}

/**
 * Mongoose plugin: bumps the catalog cache version after every write to the model, whichever route made it
 * (admin edits, order stock updates, scripts...). Add with `schema.plugin(catalogCacheInvalidation)`.
 */
export function catalogCacheInvalidation(schema) {
  const bump = function () {
    void bumpCatalogVersion();
  };

  schema.post("save", bump);
  schema.post("insertMany", bump);
  schema.post("deleteOne", { document: true, query: false }, bump);
  schema.post(
    [
      "updateOne",
      "updateMany",
      "replaceOne",
      "deleteOne",
      "deleteMany",
      "findOneAndUpdate",
      "findOneAndDelete",
      "findOneAndReplace",
    ],
    { document: false, query: true },
    bump,
  );
}

/* -------------------------------------------------------------------------- */
/*                               RESPONSE CACHE                               */
/* -------------------------------------------------------------------------- */

const MAX_KEY_URL = 512;

/**
 * Express middleware caching a successful JSON GET response in Redis.
 *
 *   router.get("/", cacheResponse({ ttl: 30 }), handler)
 *
 * Only use it on responses that are the same for every visitor (no per-user data).
 * Adds `X-Cache: HIT | MISS`. Search queries (`?q=`) and very long URLs are never cached (they are unbounded).
 *
 * @param ttl seconds a cached response stays valid
 * @param scope "catalog" = also cleared by catalog writes; "ttl" = expires by time only
 */
export function cacheResponse({ ttl = 30, scope = "catalog" } = {}) {
  return async function cacheMiddleware(req, res, next) {
    const redis = readyRedis();

    if (!redis || req.method !== "GET" || req.query.q || req.originalUrl.length > MAX_KEY_URL) {
      return next();
    }

    let key;

    try {
      const version = scope === "catalog" ? await catalogVersion(redis) : "0";
      const hash = crypto.createHash("sha1").update(req.originalUrl).digest("hex");

      key = `resp:${scope}:${version}:${hash}`;

      const hit = await redis.get(key);

      if (hit) {
        res.set("X-Cache", "HIT");
        res.type("application/json");

        return res.send(hit);
      }
    } catch {
      return next(); // Redis problem: serve normally
    }

    res.set("X-Cache", "MISS");

    const json = res.json.bind(res);

    res.json = (body) => {
      // only successful, normal responses are cached (never 404 / 500 / errors)
      if (res.statusCode === 200 && key) {
        redis.set(key, JSON.stringify(body), "EX", ttl).catch(() => {});
      }

      return json(body);
    };

    return next();
  };
}
