import { z } from "zod";
import type { BagtasDB } from "./db";

const BackupSwipeSchema = z.object({
  placeId: z.string().min(1),
  verdict: z.enum(["wishlist", "visited", "passed", "saved"]),
  swipedAt: z.number(),
  updatedAt: z.number(),
  visitedAt: z.number().optional(),
  note: z.string().optional(),
  placeIdRefreshedAt: z.number(),
  gone: z.boolean().optional(),
});

export const BackupSchema = z.object({
  schemaVersion: z.literal(1),
  exportedAt: z.number(),
  swipes: z.array(BackupSwipeSchema),
});

export type Backup = z.infer<typeof BackupSchema>;

/**
 * Exports the user's own data only — cached Google coords are stripped
 * (re-derivable, and must not be redistributed).
 */
export async function exportBackup(db: BagtasDB, now = Date.now()): Promise<Backup> {
  const records = await db.swipes.toArray();
  return {
    schemaVersion: 1,
    exportedAt: now,
    swipes: records.map(
      ({ placeId, verdict, swipedAt, updatedAt, visitedAt, note, placeIdRefreshedAt, gone }) => ({
        placeId,
        verdict,
        swipedAt,
        updatedAt,
        ...(visitedAt !== undefined && { visitedAt }),
        ...(note !== undefined && { note }),
        placeIdRefreshedAt,
        ...(gone !== undefined && { gone }),
      }),
    ),
  };
}

export async function importBackup(
  db: BagtasDB,
  payload: unknown,
): Promise<{ added: number; skipped: number }> {
  const backup = BackupSchema.parse(payload);
  let added = 0;
  let skipped = 0;
  await db.transaction("rw", db.swipes, async () => {
    for (const incoming of backup.swipes) {
      const existing = await db.swipes.get(incoming.placeId);
      if (existing && existing.updatedAt >= incoming.updatedAt) {
        skipped++;
        continue;
      }
      await db.swipes.put({ ...existing, ...incoming });
      added++;
    }
  });
  return { added, skipped };
}
