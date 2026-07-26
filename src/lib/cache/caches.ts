import type { PlaceLite } from "@/lib/types";
import type { TravelInfo } from "@/lib/api/routes-client";
import { SessionCache } from "./session-cache";

export const travelInfoCache = new SessionCache<TravelInfo>({
  ttlMs: 30 * 60_000,
  maxEntries: 300,
});

export const hydrationCache = new SessionCache<PlaceLite>({ maxEntries: 500 });
