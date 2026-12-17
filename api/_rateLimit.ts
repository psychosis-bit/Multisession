import type { VercelRequest } from '@vercel/node';

interface RateLimitEntry {
  count: number;
  resetTime: number;
}

const rateLimitMap = new Map<string, RateLimitEntry>();

const DEFAULT_WINDOW_MS = 60 * 1000; // 1 minute
const DEFAULT_MAX_REQUESTS = 30; // max requests per window per IP

/**
 * In-memory per-IP rate limiter for Vercel serverless functions.
 *
 * Tracks request counts per IP address within a sliding time window.
 * Returns { allowed: true } when under the limit, or { allowed: false,
 * retryAfter } when the limit is exceeded.
 *
 * Stale entries are purged periodically via a setInterval timer.
 */
export function rateLimit(
  req: VercelRequest,
  options: { maxRequests?: number; windowMs?: number } = {}
): { allowed: boolean; retryAfter?: number } {
  const maxRequests = options.maxRequests ?? DEFAULT_MAX_REQUESTS;
  const windowMs = options.windowMs ?? DEFAULT_WINDOW_MS;

  // Best-effort client IP extraction from common proxy headers.
  const forwardedFor = req.headers['x-forwarded-for'];
  const realIp = req.headers['x-real-ip'];
  const ip =
    (Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor) ??
    (Array.isArray(realIp) ? realIp[0] : realIp) ??
    'unknown';

  const now = Date.now();
  const entry = rateLimitMap.get(ip);

  if (!entry || now > entry.resetTime) {
    rateLimitMap.set(ip, { count: 1, resetTime: now + windowMs });
    return { allowed: true };
  }

  entry.count += 1;
  if (entry.count > maxRequests) {
    const retryAfter = Math.ceil((entry.resetTime - now) / 1000);
    return { allowed: false, retryAfter: Math.max(1, retryAfter) };
  }

  return { allowed: true };
}

// Purge expired entries from the map to prevent unbounded growth.
// Safe to call repeatedly; the interval is coarse so overhead is negligible.
setInterval(() => {
  const now = Date.now();
  for (const [ip, entry] of rateLimitMap.entries()) {
    if (now > entry.resetTime) {
      rateLimitMap.delete(ip);
    }
  }
}, DEFAULT_WINDOW_MS);
