import { describe, expect, test } from "vitest";
import { createRateLimiter } from "./rate-limit";

describe("createRateLimiter", () => {
  test("allows requests up to the bucket limit within the window", () => {
    const limiter = createRateLimiter({ nearby: { limit: 3, windowMs: 60_000 } });
    expect(limiter.check("1.2.3.4", "nearby", 0).allowed).toBe(true);
    expect(limiter.check("1.2.3.4", "nearby", 1).allowed).toBe(true);
    expect(limiter.check("1.2.3.4", "nearby", 2).allowed).toBe(true);
    const fourth = limiter.check("1.2.3.4", "nearby", 3);
    expect(fourth.allowed).toBe(false);
    expect(fourth.retryAfterSeconds).toBeGreaterThan(0);
  });

  test("window slides: old requests expire and free capacity", () => {
    const limiter = createRateLimiter({ nearby: { limit: 2, windowMs: 60_000 } });
    limiter.check("ip", "nearby", 0);
    limiter.check("ip", "nearby", 1_000);
    expect(limiter.check("ip", "nearby", 2_000).allowed).toBe(false);
    // first request (t=0) falls out of the window at t=61s
    expect(limiter.check("ip", "nearby", 61_000).allowed).toBe(true);
  });

  test("buckets and IPs are independent", () => {
    const limiter = createRateLimiter({
      nearby: { limit: 1, windowMs: 60_000 },
      routes: { limit: 1, windowMs: 60_000 },
    });
    expect(limiter.check("a", "nearby", 0).allowed).toBe(true);
    expect(limiter.check("a", "routes", 0).allowed).toBe(true);
    expect(limiter.check("b", "nearby", 0).allowed).toBe(true);
    expect(limiter.check("a", "nearby", 1).allowed).toBe(false);
  });

  test("unknown bucket always allows (fails open)", () => {
    const limiter = createRateLimiter({});
    expect(limiter.check("ip", "nearby", 0).allowed).toBe(true);
  });
});
