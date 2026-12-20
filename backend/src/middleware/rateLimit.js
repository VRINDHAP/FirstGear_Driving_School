/**
 * Zero-dependency in-memory sliding-window rate limiter middleware.
 * Protects auth, invite inspection, password reset, and public enquiry routes
 * against brute force and spam.
 */
import { sendError } from "../utils/response.js";

const buckets = new Map(); // key -> number[] (timestamps in ms)

// Periodically prune stale entries so memory stays bounded.
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000;
const timer = setInterval(() => {
  const cutoff = Date.now() - 60 * 60 * 1000;
  for (const [key, timestamps] of buckets.entries()) {
    const fresh = timestamps.filter((t) => t > cutoff);
    if (fresh.length === 0) buckets.delete(key);
    else buckets.set(key, fresh);
  }
}, CLEANUP_INTERVAL_MS);
if (timer.unref) timer.unref();

/**
 * Pure check helper (exported for unit tests).
 */
export function checkRateLimit({ store, key, maxRequests, windowMs, now = Date.now() }) {
  const cutoff = now - windowMs;
  const recent = (store.get(key) || []).filter((t) => t > cutoff);
  if (recent.length >= maxRequests) {
    const retryAfterSec = Math.max(1, Math.ceil((recent[0] + windowMs - now) / 1000));
    store.set(key, recent);
    return { allowed: false, remaining: 0, retryAfterSec };
  }
  recent.push(now);
  store.set(key, recent);
  return { allowed: true, remaining: maxRequests - recent.length, retryAfterSec: 0 };
}

/**
 * Express middleware factory.
 */
export function rateLimit({ name = "default", maxRequests = 30, windowMs = 15 * 60 * 1000 } = {}) {
  return (req, res, next) => {
    const ip = req.ip || req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "unknown";
    const key = `${name}:${String(ip).split(",")[0].trim()}`;
    const result = checkRateLimit({ store: buckets, key, maxRequests, windowMs });
    res.setHeader("X-RateLimit-Remaining", String(result.remaining));
    if (!result.allowed) {
      res.setHeader("Retry-After", String(result.retryAfterSec));
      return sendError(
        res,
        429,
        `Too many requests. Please wait ${result.retryAfterSec} seconds and try again.`,
        "RATE_LIMITED"
      );
    }
    return next();
  };
}
