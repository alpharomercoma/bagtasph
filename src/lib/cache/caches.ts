import type { PlaceInsights, PlaceLite } from "@/lib/types";
import type { TravelInfo } from "@/lib/api/routes-client";
import { SessionCache } from "./session-cache";

export const travelInfoCache = new SessionCache<TravelInfo>({
  ttlMs: 30 * 60_000,
  maxEntries: 300,
});

export const hydrationCache = new SessionCache<PlaceLite>({ maxEntries: 500 });

/** Ratings/reviews are the priciest SKU — cache aggressively for the session. */
export const insightsCache = new SessionCache<PlaceInsights>({ maxEntries: 300 });
