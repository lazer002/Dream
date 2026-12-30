// utils/redis.js
//
// ONE optional Redis connection. Redis is only ever a speed-up:
//   - no REDIS_URL set  -> getRedis() returns null and everything uses MongoDB / memory as before
//   - Redis is down     -> commands fail fast (1s) and callers fall back to MongoDB
// So the API keeps working with or without Redis.
//
// Env:  REDIS_URL=redis://host:6379   (use rediss:// for TLS, e.g. ElastiCache / Upstash)
//       REDIS_PREFIX=urbanzoro        (optional key prefix; useful if Redis is shared)

import Redis from "ioredis";

let client = null;
let created = false;
let lastErrorLog = 0;

export function getRedis() {
  if (created) return client;

  created = true;

  const url = process.env.REDIS_URL;

  if (!url) return null;

  client = new Redis(url, {
    keyPrefix: `${process.env.REDIS_PREFIX || "urbanzoro"}:`,
    connectTimeout: 5000,
    // A slow Redis must never make the API slow: give up on a command after 1s.
    commandTimeout: 1000,
    maxRetriesPerRequest: 1,
    retryStrategy: (times) => Math.min(times * 200, 3000),
  });

  client.on("error", (err) => {
    // log at most once a minute, not on every failed reconnect
    if (Date.now() - lastErrorLog > 60 * 1000) {
      lastErrorLog = Date.now();
      console.error("Redis error (continuing without cache):", err.message);
    }
  });

  client.on("ready", () => console.log("Redis connected"));

  return client;
}

/**
 * The Redis client only when it is connected right now, else null. Callers use this per request so that while
 * Redis is down they skip it instantly (no waiting for a timeout) and fall back to MongoDB / memory.
 */
export function readyRedis() {
  const redis = getRedis();

  return redis && redis.status === "ready" ? redis : null;
}

/** "up" | "down" | "off" (off = not configured). For /api/health. */
export function redisStatus() {
  if (!process.env.REDIS_URL) return "off";

  return client?.status === "ready" ? "up" : "down";
}

export async function closeRedis() {
  if (!client) return;

  try {
    await client.quit();
  } catch {
    client.disconnect();
  }
}
