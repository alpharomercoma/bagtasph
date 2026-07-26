import { travelInfoCache } from "@/lib/cache/caches";
import type { SessionCache } from "@/lib/cache/session-cache";
import { haversineKm } from "@/lib/geo/haversine";
import { estimateRouteMetricsFallback } from "@/lib/geo/route-fallback";
import type { LatLng, RouteMetrics } from "@/lib/types";
import { postJson } from "./http";

export interface ModeMetrics extends RouteMetrics {
  /** True when derived locally instead of routed by Google. */
  estimated?: boolean;
  /** True when even the distance is a haversine guess (all modes failed). */
  rough?: boolean;
}

export interface TravelInfo {
  drive?: ModeMetrics;
  walk?: ModeMetrics;
  twoWheeler?: ModeMetrics;
  bicycle?: ModeMetrics;
  warnings: string[];
}

/** Google has no BICYCLE routing in the PH — estimate from road distance. */
const BICYCLE_SPEED_KMH = 14;
/** Motorcycles filter through Metro Manila traffic ≈15% faster than cars. */
const MOTO_VS_CAR_FACTOR = 0.85;

type ModeResponse = (RouteMetrics & { warnings?: string[] }) | { error: string };

function bikeFrom(base: RouteMetrics): ModeMetrics {
  return {
    distanceKm: base.distanceKm,
    durationMin: Math.round((base.distanceKm / BICYCLE_SPEED_KMH) * 60),
    estimated: true,
  };
}

export async function getTravelInfo(
  origin: LatLng,
  destination: LatLng,
  placeId: string,
  cache: SessionCache<TravelInfo> = travelInfoCache,
): Promise<TravelInfo> {
  const key = `${origin.lat.toFixed(3)},${origin.lng.toFixed(3)}:${placeId}`;
  return cache.getOrCreate(key, async () => {
    const data = await postJson<Record<string, ModeResponse>>("/api/routes/travel-times", {
      origin,
      destination,
    });
    const ok = (m?: ModeResponse): (RouteMetrics & { warnings?: string[] }) | undefined =>
      m && !("error" in m) ? m : undefined;

    const drive = ok(data.drive);
    const walk = ok(data.walk);
    const twoWheelerReal = ok(data.twoWheeler);
    const warnings = [
      ...new Set([drive, walk, twoWheelerReal].flatMap((m) => m?.warnings ?? [])),
    ];

    if (!drive && !walk && !twoWheelerReal) {
      const fb = estimateRouteMetricsFallback(haversineKm(origin, destination));
      const rough = (m: RouteMetrics): ModeMetrics => ({ ...m, estimated: true, rough: true });
      return {
        drive: rough(fb.drive),
        walk: rough(fb.walk),
        twoWheeler: rough(fb.twoWheeler),
        bicycle: { ...bikeFrom(fb.drive), rough: true },
        warnings,
      };
    }

    const metrics = (m: RouteMetrics): ModeMetrics => ({
      distanceKm: m.distanceKm,
      durationMin: m.durationMin,
    });
    const twoWheeler: ModeMetrics | undefined =
      (twoWheelerReal && metrics(twoWheelerReal)) ??
      (drive && {
        distanceKm: drive.distanceKm,
        durationMin: Math.round(drive.durationMin * MOTO_VS_CAR_FACTOR),
        estimated: true,
      });
    const bikeBase = drive ?? walk ?? twoWheelerReal;

    return {
      drive: drive && metrics(drive),
      walk: walk && metrics(walk),
      twoWheeler,
      bicycle: bikeBase && bikeFrom(bikeBase),
      warnings,
    };
  });
}
