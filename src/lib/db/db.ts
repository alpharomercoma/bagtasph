import Dexie, { type Table } from "dexie";
import type { Verdict } from "@/lib/types";

/**
 * Google ToS shapes this schema: only the place ID may live here forever
 * (refresh if >12 months old); lat/lng for at most 30 days; everything else
 * (names, photos, addresses) is rehydrated live and never persisted.
 */
export interface SwipeRecord {
  placeId: string;
  verdict: Verdict;
  swipedAt: number;
  updatedAt: number;
  visitedAt?: number;
  /** User's own note — not Google content, unrestricted. */
  note?: string;
  lat?: number;
  lng?: number;
  coordsCachedAt?: number;
  placeIdRefreshedAt: number;
  /** Set when Google reports the place no longer exists. */
  gone?: boolean;
}

export interface KvEntry {
  key: string;
  value: unknown;
}

export class BagtasDB extends Dexie {
  swipes!: Table<SwipeRecord, string>;
  kv!: Table<KvEntry, string>;

  // Storage name stays "libot" (pre-rename) so existing local browser data
  // isn't orphaned — this is an internal identifier, never shown to users.
  constructor(name = "libot") {
    super(name);
    this.version(1).stores({
      swipes: "&placeId, verdict, swipedAt, coordsCachedAt, placeIdRefreshedAt",
      kv: "&key",
    });
  }
}

let defaultDb: BagtasDB | undefined;

export function getDb(): BagtasDB {
  defaultDb ??= new BagtasDB();
  return defaultDb;
}
