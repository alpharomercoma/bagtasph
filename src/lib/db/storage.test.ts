import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { BagtasDB } from "./db";
import { createSwipesRepo } from "./swipes-repo";
import { sweepExpiredCoords, refreshStalePlaceIds } from "./maintenance";
import { exportBackup, importBackup } from "./backup";

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 6, 26);

let db: BagtasDB;
let repo: ReturnType<typeof createSwipesRepo>;

beforeEach(() => {
  db = new BagtasDB(`bagtas-test-${Math.random().toString(36).slice(2)}`);
  repo = createSwipesRepo(db);
});

afterEach(async () => {
  await db.delete();
});

describe("swipes repo", () => {
  test("recordSwipe persists verdict and coords, getSwipedPlaceIds returns it", async () => {
    await repo.recordSwipe({ placeId: "p1", verdict: "wishlist", coords: { lat: 14.6, lng: 121 } });
    const ids = await repo.getSwipedPlaceIds();
    expect(ids.has("p1")).toBe(true);
    const rec = await db.swipes.get("p1");
    expect(rec?.verdict).toBe("wishlist");
    expect(rec?.lat).toBe(14.6);
    expect(rec?.coordsCachedAt).toBeTypeOf("number");
  });

  test("re-swiping the same place updates the verdict, not a duplicate row", async () => {
    await repo.recordSwipe({ placeId: "p1", verdict: "passed" });
    await repo.recordSwipe({ placeId: "p1", verdict: "wishlist" });
    expect(await db.swipes.count()).toBe(1);
    expect((await db.swipes.get("p1"))?.verdict).toBe("wishlist");
  });

  test("listByVerdict returns newest-first", async () => {
    await repo.recordSwipe({ placeId: "old", verdict: "wishlist" }, NOW - DAY);
    await repo.recordSwipe({ placeId: "new", verdict: "wishlist" }, NOW);
    await repo.recordSwipe({ placeId: "other", verdict: "passed" }, NOW);
    const list = await repo.listByVerdict("wishlist");
    expect(list.map((r) => r.placeId)).toEqual(["new", "old"]);
  });

  test("moveToVerdict('visited') stamps visitedAt", async () => {
    await repo.recordSwipe({ placeId: "p1", verdict: "wishlist" });
    await repo.moveToVerdict("p1", "visited", NOW);
    const rec = await db.swipes.get("p1");
    expect(rec?.verdict).toBe("visited");
    expect(rec?.visitedAt).toBe(NOW);
  });

  test("undoSwipe removes the record", async () => {
    await repo.recordSwipe({ placeId: "p1", verdict: "passed" });
    await repo.undoSwipe("p1");
    expect(await db.swipes.get("p1")).toBeUndefined();
  });

  test("countsByVerdict tallies each list", async () => {
    await repo.recordSwipe({ placeId: "a", verdict: "wishlist" });
    await repo.recordSwipe({ placeId: "b", verdict: "wishlist" });
    await repo.recordSwipe({ placeId: "c", verdict: "visited" });
    expect(await repo.countsByVerdict()).toEqual({ wishlist: 2, visited: 1, passed: 0, saved: 0 });
  });
});

describe("maintenance", () => {
  test("sweepExpiredCoords clears only coords older than 30 days, keeps records", async () => {
    await db.swipes.bulkPut([
      {
        placeId: "stale",
        verdict: "wishlist",
        swipedAt: NOW - 40 * DAY,
        updatedAt: NOW - 40 * DAY,
        lat: 14.6,
        lng: 121,
        coordsCachedAt: NOW - 31 * DAY,
        placeIdRefreshedAt: NOW - 40 * DAY,
      },
      {
        placeId: "fresh",
        verdict: "wishlist",
        swipedAt: NOW - DAY,
        updatedAt: NOW - DAY,
        lat: 14.7,
        lng: 121.1,
        coordsCachedAt: NOW - DAY,
        placeIdRefreshedAt: NOW - DAY,
      },
    ]);
    const cleared = await sweepExpiredCoords(db, NOW);
    expect(cleared).toBe(1);
    const stale = await db.swipes.get("stale");
    expect(stale).toBeDefined();
    expect(stale?.lat).toBeUndefined();
    expect(stale?.coordsCachedAt).toBeUndefined();
    expect((await db.swipes.get("fresh"))?.lat).toBe(14.7);
  });

  test("refreshStalePlaceIds refreshes only rows older than 11 months and re-keys changed ids", async () => {
    const MONTH = 30 * DAY;
    await db.swipes.bulkPut([
      {
        placeId: "ancient",
        verdict: "visited",
        swipedAt: NOW - 12 * MONTH,
        updatedAt: NOW - 12 * MONTH,
        placeIdRefreshedAt: NOW - 12 * MONTH,
      },
      {
        placeId: "recent",
        verdict: "visited",
        swipedAt: NOW - MONTH,
        updatedAt: NOW - MONTH,
        placeIdRefreshedAt: NOW - MONTH,
      },
    ]);
    const asked: string[] = [];
    await refreshStalePlaceIds(db, {
      now: NOW,
      refreshFn: async (id) => {
        asked.push(id);
        return { id: "ancient-v2" };
      },
    });
    expect(asked).toEqual(["ancient"]);
    expect(await db.swipes.get("ancient")).toBeUndefined();
    const rekeyed = await db.swipes.get("ancient-v2");
    expect(rekeyed?.verdict).toBe("visited");
    expect(rekeyed?.placeIdRefreshedAt).toBe(NOW);
  });

  test("refreshStalePlaceIds flags NOT_FOUND places", async () => {
    await db.swipes.put({
      placeId: "gone",
      verdict: "wishlist",
      swipedAt: 0,
      updatedAt: 0,
      placeIdRefreshedAt: 0,
    });
    await refreshStalePlaceIds(db, {
      now: NOW,
      refreshFn: async () => ({ status: "NOT_FOUND" }),
    });
    expect((await db.swipes.get("gone"))?.gone).toBe(true);
  });
});

describe("backup", () => {
  test("exportBackup strips cached Google coords", async () => {
    await repo.recordSwipe({
      placeId: "p1",
      verdict: "wishlist",
      coords: { lat: 14.6, lng: 121 },
    });
    const backup = await exportBackup(db);
    expect(backup.schemaVersion).toBe(1);
    expect(backup.swipes).toHaveLength(1);
    expect(backup.swipes[0]).not.toHaveProperty("lat");
    expect(backup.swipes[0]).not.toHaveProperty("lng");
    expect(backup.swipes[0].placeId).toBe("p1");
  });

  test("importBackup merges by newer updatedAt", async () => {
    await db.swipes.put({
      placeId: "p1",
      verdict: "passed",
      swipedAt: NOW,
      updatedAt: NOW,
      placeIdRefreshedAt: NOW,
    });
    const result = await importBackup(db, {
      schemaVersion: 1,
      exportedAt: NOW,
      swipes: [
        // older than local — must NOT overwrite
        { placeId: "p1", verdict: "wishlist", swipedAt: NOW - DAY, updatedAt: NOW - DAY, placeIdRefreshedAt: NOW - DAY },
        // new record — must be added
        { placeId: "p2", verdict: "visited", swipedAt: NOW, updatedAt: NOW, placeIdRefreshedAt: NOW },
      ],
    });
    expect(result).toEqual({ added: 1, skipped: 1 });
    expect((await db.swipes.get("p1"))?.verdict).toBe("passed");
    expect((await db.swipes.get("p2"))?.verdict).toBe("visited");
  });

  test("importBackup rejects malformed payloads", async () => {
    await expect(importBackup(db, { nope: true })).rejects.toThrow();
  });
});
