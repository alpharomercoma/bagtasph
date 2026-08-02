import type { BagtasDB } from "./db";

const DAY = 24 * 60 * 60 * 1000;
/** Google ToS: cached lat/lng must be deleted after 30 consecutive days. */
const COORD_TTL_MS = 30 * DAY;
/** Google recommends refreshing place IDs older than 12 months; act at 11. */
const ID_REFRESH_AGE_MS = 11 * 30 * DAY;
const MAINTENANCE_INTERVAL_MS = DAY;
const LAST_RUN_KEY = "lastMaintenanceAt";

export async function sweepExpiredCoords(db: BagtasDB, now = Date.now()): Promise<number> {
  return db.swipes
    .where("coordsCachedAt")
    .below(now - COORD_TTL_MS)
    .modify((rec) => {
      delete rec.lat;
      delete rec.lng;
      delete rec.coordsCachedAt;
    });
}

export type RefreshPlaceIdFn = (
  placeId: string,
) => Promise<{ id: string } | { status: "NOT_FOUND" }>;

export async function refreshStalePlaceIds(
  db: BagtasDB,
  opts: { refreshFn: RefreshPlaceIdFn; limit?: number; now?: number },
): Promise<void> {
  const now = opts.now ?? Date.now();
  const stale = await db.swipes
    .where("placeIdRefreshedAt")
    .below(now - ID_REFRESH_AGE_MS)
    .limit(opts.limit ?? 20)
    .toArray();

  for (const rec of stale) {
    try {
      const result = await opts.refreshFn(rec.placeId);
      if ("status" in result) {
        await db.swipes.update(rec.placeId, { gone: true, placeIdRefreshedAt: now });
      } else if (result.id !== rec.placeId) {
        await db.transaction("rw", db.swipes, async () => {
          await db.swipes.delete(rec.placeId);
          await db.swipes.put({ ...rec, placeId: result.id, placeIdRefreshedAt: now });
        });
      } else {
        await db.swipes.update(rec.placeId, { placeIdRefreshedAt: now });
      }
    } catch {
      // Offline or quota — leave the record for the next run.
    }
  }
}

/** Runs the ToS-mandated cleanups at most once per day. Call on app boot. */
export async function runStartupMaintenance(
  db: BagtasDB,
  refreshFn: RefreshPlaceIdFn,
  now = Date.now(),
): Promise<void> {
  const last = (await db.kv.get(LAST_RUN_KEY))?.value as number | undefined;
  if (last !== undefined && now - last < MAINTENANCE_INTERVAL_MS) return;
  await sweepExpiredCoords(db, now);
  await refreshStalePlaceIds(db, { refreshFn, now });
  await db.kv.put({ key: LAST_RUN_KEY, value: now });
}
