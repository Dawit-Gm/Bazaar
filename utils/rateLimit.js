// Destination in: utils/rateLimit.js  (replaces the whole file)
//
// Needs: npm i @upstash/ratelimit @upstash/redis
// Env (free tier is enough): UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN
//
// In-memory counters do NOT work on Vercel (each serverless instance has its own memory),
// so production needs a shared store. Without the Upstash variables this falls back to
// per-instance memory: fine for `npm run dev`, only best-effort in production.
//
// If Redis itself is unreachable the limiter FAILS OPEN (the request is allowed and the
// error is logged), so an Upstash outage can never lock customers out of the shop.
import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';

const hasUpstash = Boolean(
  process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
);
const redis = hasUpstash ? Redis.fromEnv() : null;
const limiters = new Map();
const memory = new Map();
let warned = false;

export function clientIp(req) {
  // On Vercel the platform sets x-forwarded-for; the first entry is the client.
  const xff = req.headers?.['x-forwarded-for'];
  const first = (Array.isArray(xff) ? xff[0] : xff || '').split(',')[0].trim();
  return first || req.socket?.remoteAddress || 'unknown';
}

// -> { success: boolean, retryAfterSec: number }
export async function checkLimit(bucket, identifier, { limit, windowSec }) {
  const id = `${bucket}:${identifier}`;

  if (redis) {
    try {
      const k = `${bucket}:${limit}:${windowSec}`;
      if (!limiters.has(k)) {
        limiters.set(
          k,
          new Ratelimit({
            redis,
            limiter: Ratelimit.slidingWindow(limit, `${windowSec} s`),
            prefix: `bazaar:${bucket}`,
          })
        );
      }
      const r = await limiters.get(k).limit(identifier);
      return {
        success: r.success,
        retryAfterSec: Math.max(1, Math.ceil((r.reset - Date.now()) / 1000)),
      };
    } catch (err) {
      console.error('[rateLimit] Redis error, allowing the request:', err?.name || 'error');
      return { success: true, retryAfterSec: 0 };
    }
  }

  if (!warned && process.env.NODE_ENV === 'production') {
    warned = true;
    console.warn('[rateLimit] Upstash not configured: using per-instance memory (weak).');
  }
  const now = Date.now();
  const hits = (memory.get(id) || []).filter((t) => now - t < windowSec * 1000);
  if (hits.length >= limit) {
    memory.set(id, hits);
    return { success: false, retryAfterSec: Math.ceil((hits[0] + windowSec * 1000 - now) / 1000) };
  }
  hits.push(now);
  memory.set(id, hits);
  return { success: true, retryAfterSec: 0 };
}

// API-route helper. Returns true if it already sent a 429 (caller should `return`).
export async function rateLimit(req, res, bucket, opts, identifier = clientIp(req)) {
  const r = await checkLimit(bucket, identifier, opts);
  if (r.success) return false;
  res.setHeader('Retry-After', String(r.retryAfterSec));
  res.status(429).json({ message: 'Too many requests. Please try again later.' });
  return true;
}