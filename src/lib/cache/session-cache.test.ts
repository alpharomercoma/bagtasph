import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { SessionCache } from "./session-cache";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("SessionCache", () => {
  test("stores and returns values", () => {
    const cache = new SessionCache<number>();
    cache.set("a", 1);
    expect(cache.get("a")).toBe(1);
    expect(cache.get("missing")).toBeUndefined();
  });

  test("expires entries after ttlMs", () => {
    const cache = new SessionCache<number>({ ttlMs: 1000 });
    cache.set("a", 1);
    vi.advanceTimersByTime(999);
    expect(cache.get("a")).toBe(1);
    vi.advanceTimersByTime(2);
    expect(cache.get("a")).toBeUndefined();
  });

  test("evicts the oldest entry past maxEntries", () => {
    const cache = new SessionCache<number>({ maxEntries: 2 });
    cache.set("a", 1);
    cache.set("b", 2);
    cache.set("c", 3);
    expect(cache.get("a")).toBeUndefined();
    expect(cache.get("b")).toBe(2);
    expect(cache.get("c")).toBe(3);
  });

  test("getOrCreate dedupes concurrent in-flight requests", async () => {
    const cache = new SessionCache<string>();
    const factory = vi.fn().mockResolvedValue("value");
    const [a, b] = await Promise.all([
      cache.getOrCreate("k", factory),
      cache.getOrCreate("k", factory),
    ]);
    expect(a).toBe("value");
    expect(b).toBe("value");
    expect(factory).toHaveBeenCalledTimes(1);
  });

  test("getOrCreate caches the resolved value for later calls", async () => {
    const cache = new SessionCache<string>();
    const factory = vi.fn().mockResolvedValue("value");
    await cache.getOrCreate("k", factory);
    await cache.getOrCreate("k", factory);
    expect(factory).toHaveBeenCalledTimes(1);
  });

  test("a rejected factory is not cached — next call retries", async () => {
    const cache = new SessionCache<string>();
    const factory = vi
      .fn()
      .mockRejectedValueOnce(new Error("boom"))
      .mockResolvedValueOnce("recovered");
    await expect(cache.getOrCreate("k", factory)).rejects.toThrow("boom");
    await expect(cache.getOrCreate("k", factory)).resolves.toBe("recovered");
    expect(factory).toHaveBeenCalledTimes(2);
  });
});
