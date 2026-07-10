/**
 * Best-effort in-memory rate limiter. Adequate for a take-home; in a
 * high-traffic deployment swap for Upstash Redis (same interface).
 */
const buckets = new Map<string, { count: number; reset: number }>();

export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || now > b.reset) {
    buckets.set(key, { count: 1, reset: now + windowMs });
    return true;
  }
  if (b.count >= limit) return false;
  b.count++;
  return true;
}

/**
 * Best-effort client IP. Prefers platform-set, harder-to-spoof headers
 * (Vercel / Cloudflare) over the raw X-Forwarded-For, which a client can forge.
 * Behind an untrusted network this is advisory only — pair sensitive endpoints
 * with a global limiter (see `rateLimit` callers) so spoofing the IP can't lift
 * the ceiling.
 */
export function clientIp(req: Request): string {
  const h = req.headers;
  return (
    h.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ||
    h.get("cf-connecting-ip")?.trim() ||
    h.get("x-real-ip")?.trim() ||
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown"
  );
}
