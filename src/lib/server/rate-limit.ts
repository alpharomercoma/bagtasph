export interface BucketConfig {
  limit: number;
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds?: number;
}

/**
 * In-memory sliding-window limiter. Best-effort on serverless (per-instance);
 * exact for single-instance self-hosters. Cloud quota caps in the Google
 * console remain the real spend guardrail.
 */
export function createRateLimiter(buckets: Record<string, BucketConfig>) {
  const hits = new Map<string, number[]>();
  return {
    check(ip: string, bucket: string, now = Date.now()): RateLimitResult {
      const cfg = buckets[bucket];
      if (!cfg) return { allowed: true };
      const key = `${ip}:${bucket}`;
      const recent = (hits.get(key) ?? []).filter((t) => t > now - cfg.windowMs);
      if (recent.length >= cfg.limit) {
        hits.set(key, recent);
        const retryAfterSeconds = Math.max(1, Math.ceil((recent[0] + cfg.windowMs - now) / 1000));
        return { allowed: false, retryAfterSeconds };
      }
      recent.push(now);
      hits.set(key, recent);
      return { allowed: true };
    },
    reset(): void {
      hits.clear();
    },
  };
}

export const DEFAULT_LIMITS: Record<string, BucketConfig> = {
  // One deck build/tier fires one search per enabled category group (11 groups
  // when all are on); a sparse-area refill can walk all 6 tiers in one pass
  // (see MAX_NEARBY_TIERS in deck-store.ts) before finding fresh places, so a
  // single refill can burst up to ~66 calls. Cap generously above that.
  nearby: { limit: 90, windowMs: 60_000 },
  details: { limit: 30, windowMs: 60_000 },
  insights: { limit: 20, windowMs: 60_000 },
  // Each search-mode refill fetches one page (20 results); binge-swiping
  // through a popular query can page several times a minute.
  search: { limit: 30, windowMs: 60_000 },
  photo: { limit: 60, windowMs: 60_000 },
  routes: { limit: 30, windowMs: 60_000 },
};

const globalLimiter = createRateLimiter(DEFAULT_LIMITS);

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || "unknown";
}

export function checkRateLimit(request: Request, bucket: string): RateLimitResult {
  return globalLimiter.check(getClientIp(request), bucket);
}

export function resetRateLimiter(): void {
  globalLimiter.reset();
}
