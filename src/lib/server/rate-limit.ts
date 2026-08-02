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
  // One deck build fires one search per enabled category group (11 groups when
  // all are on) — allow two full rebuilds per minute plus margin.
  nearby: { limit: 24, windowMs: 60_000 },
  details: { limit: 30, windowMs: 60_000 },
  insights: { limit: 20, windowMs: 60_000 },
  search: { limit: 12, windowMs: 60_000 },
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
