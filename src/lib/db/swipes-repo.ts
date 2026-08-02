import type { LatLng, Verdict } from "@/lib/types";
import type { BagtasDB, SwipeRecord } from "./db";

export interface RecordSwipeInput {
  placeId: string;
  verdict: Verdict;
  coords?: LatLng;
  note?: string;
}

export function createSwipesRepo(db: BagtasDB) {
  return {
    async recordSwipe(input: RecordSwipeInput, now = Date.now()): Promise<void> {
      const existing = await db.swipes.get(input.placeId);
      const record: SwipeRecord = {
        placeId: input.placeId,
        verdict: input.verdict,
        swipedAt: existing?.swipedAt ?? now,
        updatedAt: now,
        visitedAt:
          input.verdict === "visited" ? (existing?.visitedAt ?? now) : existing?.visitedAt,
        note: input.note ?? existing?.note,
        lat: input.coords?.lat ?? existing?.lat,
        lng: input.coords?.lng ?? existing?.lng,
        coordsCachedAt: input.coords ? now : existing?.coordsCachedAt,
        placeIdRefreshedAt: existing?.placeIdRefreshedAt ?? now,
      };
      await db.swipes.put(record);
    },

    async undoSwipe(placeId: string): Promise<void> {
      await db.swipes.delete(placeId);
    },

    async removeSwipe(placeId: string): Promise<void> {
      await db.swipes.delete(placeId);
    },

    async getSwipedPlaceIds(): Promise<Set<string>> {
      return new Set(await db.swipes.toCollection().primaryKeys());
    },

    async listByVerdict(verdict: Verdict): Promise<SwipeRecord[]> {
      const records = await db.swipes.where("verdict").equals(verdict).toArray();
      return records.sort((a, b) => b.updatedAt - a.updatedAt);
    },

    async moveToVerdict(placeId: string, verdict: Verdict, now = Date.now()): Promise<void> {
      await db.swipes
        .where("placeId")
        .equals(placeId)
        .modify((rec) => {
          rec.verdict = verdict;
          rec.updatedAt = now;
          if (verdict === "visited") rec.visitedAt ??= now;
        });
    },

    async setNote(placeId: string, note: string, now = Date.now()): Promise<void> {
      await db.swipes
        .where("placeId")
        .equals(placeId)
        .modify((rec) => {
          rec.note = note;
          rec.updatedAt = now;
        });
    },

    async countsByVerdict(): Promise<Record<Verdict, number>> {
      const [wishlist, visited, passed, saved] = await Promise.all([
        db.swipes.where("verdict").equals("wishlist").count(),
        db.swipes.where("verdict").equals("visited").count(),
        db.swipes.where("verdict").equals("passed").count(),
        db.swipes.where("verdict").equals("saved").count(),
      ]);
      return { wishlist, visited, passed, saved };
    },
  };
}

export type SwipesRepo = ReturnType<typeof createSwipesRepo>;
