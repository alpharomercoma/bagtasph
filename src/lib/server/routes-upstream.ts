import type { LatLng } from "@/lib/types";
import { ROUTES_FIELD_MASK } from "./field-masks";
import { googleFetch, UpstreamError } from "./google-fetch";

const ROUTES_URL = "https://routes.googleapis.com/directions/v2:computeRoutes";

export type TravelMode = "DRIVE" | "WALK" | "TWO_WHEELER";

export interface RouteResult {
  distanceKm: number;
  durationMin: number;
  warnings: string[];
}

interface ComputeRoutesResponse {
  routes?: { duration?: string; distanceMeters?: number; warnings?: string[] }[];
}

export async function computeRouteUpstream(
  apiKey: string,
  origin: LatLng,
  destination: LatLng,
  travelMode: TravelMode,
): Promise<RouteResult> {
  const waypoint = (p: LatLng) => ({
    location: { latLng: { latitude: p.lat, longitude: p.lng } },
  });
  const data = await googleFetch<ComputeRoutesResponse>(ROUTES_URL, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask": ROUTES_FIELD_MASK,
    },
    body: JSON.stringify({
      origin: waypoint(origin),
      destination: waypoint(destination),
      travelMode,
    }),
  });
  const route = data.routes?.[0];
  if (!route?.duration || route.distanceMeters === undefined) {
    throw new UpstreamError("UNAVAILABLE", 200);
  }
  const seconds = Number.parseInt(route.duration, 10);
  return {
    distanceKm: route.distanceMeters / 1000,
    durationMin: Math.round(seconds / 60),
    warnings: route.warnings ?? [],
  };
}
