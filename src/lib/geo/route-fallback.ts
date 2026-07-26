import type { RouteMetrics } from "@/lib/types";

/** Typical road-distance inflation over straight-line distance in PH cities. */
const ROAD_FACTOR = 1.3;

/** Average urban speeds (km/h) used only when the Routes API is unavailable. */
const SPEED_KMH = { drive: 20, twoWheeler: 24, walk: 4.5 } as const;

export interface FallbackRouteMetrics {
  drive: RouteMetrics;
  twoWheeler: RouteMetrics;
  walk: RouteMetrics;
}

export function estimateRouteMetricsFallback(haversineKm: number): FallbackRouteMetrics {
  const distanceKm = haversineKm * ROAD_FACTOR;
  const metrics = (speedKmh: number): RouteMetrics => ({
    distanceKm,
    durationMin: Math.round((distanceKm / speedKmh) * 60),
  });
  return {
    drive: metrics(SPEED_KMH.drive),
    twoWheeler: metrics(SPEED_KMH.twoWheeler),
    walk: metrics(SPEED_KMH.walk),
  };
}
