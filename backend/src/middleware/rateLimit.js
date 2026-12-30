// middleware/rateLimit.js
//
// Per-IP limits (needs `app.set("trust proxy", ...)` in server.js so req.ip is
// the real client behind nginx/ALB, not the proxy). Same limits for web and
// app. Per-email OTP limits live in routes/auth.js (stored in the database).

import rateLimit, { MemoryStore } from "express-rate-limit";
import { getRedis, readyRedis } from "../utils/redis.js";

/**
 * Counts hits in Redis so the limit is shared by every server instance and survives restarts (the default
 * in-memory store is per process: 3 instances would allow 3x the limit). Without REDIS_URL the default in-memory
 * store is used. While Redis is down the limiter falls back to per-process counting (never blocks customers, never
 * waits on a dead connection); `passOnStoreError` covers any other Redis error.
 */
class RedisRateStore {
  constructor(prefix) {
    this.prefix = `rl:${prefix}:`;
    this.fallback = new MemoryStore();
  }

  init(options) {
    this.windowMs = options.windowMs;
    this.fallback.init(options);
  }

  async increment(key) {
    const redis = readyRedis();

    if (!redis) return this.fallback.increment(key);

    const redisKey = this.prefix + key;

    const [[, totalHits], [, ttl]] = await redis
      .multi()
      .incr(redisKey)
      .pttl(redisKey)
      .exec();

    let remaining = ttl;

    // first hit in the window (or a key that lost its expiry): start the window now
    if (totalHits === 1 || ttl < 0) {
      await redis.pexpire(redisKey, this.windowMs);
      remaining = this.windowMs;
    }

    return { totalHits, resetTime: new Date(Date.now() + remaining) };
  }

  async decrement(key) {
    const redis = readyRedis();

    if (!redis) return this.fallback.decrement(key);

    await redis.decr(this.prefix + key);
  }

  async resetKey(key) {
    const redis = readyRedis();

    if (!redis) return this.fallback.resetKey(key);

    await redis.del(this.prefix + key);
  }
}

let limiterCount = 0;

const make = (windowMs, limit, message) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { error: message, code: "RATE_LIMITED" },
    ...(getRedis()
      ? { store: new RedisRateStore(String(limiterCount++)), passOnStoreError: true }
      : {}),
  });

/** Everything under /api: generous, only stops floods/scrapers. */
export const apiLimiter = make(60 * 1000, 300, "Too many requests, please slow down");

/** Password login, register, OTP verify, Google login. */
export const authLimiter = make(15 * 60 * 1000, 30, "Too many login attempts, try again later");

/** Sending OTP emails. */
export const otpSendLimiter = make(15 * 60 * 1000, 8, "Too many codes requested, try again later");

/** Token refresh (called automatically by clients). */
export const refreshLimiter = make(15 * 60 * 1000, 120, "Too many requests");

/** Placing orders. */
export const orderLimiter = make(10 * 60 * 1000, 15, "Too many orders, try again later");

/** Payment verification calls (each one hits the Razorpay API). */
export const paymentCheckLimiter = make(15 * 60 * 1000, 40, "Too many requests");

/** Checking discount codes (stops guessing codes). */
export const couponCheckLimiter = make(15 * 60 * 1000, 30, "Too many code attempts, try again later");

/** Anything that sends an email or creates a ticket (track-email, returns...). */
export const emailActionLimiter = make(15 * 60 * 1000, 10, "Too many requests, try again later");

/** Newsletter / contact / product request forms. */
export const formLimiter = make(60 * 1000, 5, "Too many requests, try again in a minute");

/** Image uploads. */
export const uploadLimiter = make(15 * 60 * 1000, 30, "Too many uploads, try again later");

const guestUploadLimit = make(60 * 60 * 1000, 6, "Too many uploads, try again later");

/** Stricter upload limit for guests (anyone can invent a guest id). Logged-in users skip it. */
export const guestUploadLimiter = (req, res, next) =>
  req.user ? next() : guestUploadLimit(req, res, next);

const guestCodLimit = make(60 * 60 * 1000, 8, "Too many cash-on-delivery orders, try again later");

/** Guest cash-on-delivery orders are confirmed (and take stock) with no payment: limit them per IP. */
export const guestCodLimiter = (req, res, next) =>
  !req.user && req.body?.paymentMethod === "cod" ? guestCodLimit(req, res, next) : next();
