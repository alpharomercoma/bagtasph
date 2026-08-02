import { hydrationCache, insightsCache } from "@/lib/cache/caches";
import type { SessionCache } from "@/lib/cache/session-cache";
import type { LatLng, PlaceInsights, PlaceLite } from "@/lib/types";
import { postJson } from "./http";

const DETAILS_CHUNK_SIZE = 10;

export async function searchNearby(params: {
  origin: LatLng;
  radiusMeters: number;
  includedTypes: string[];
  rank?: "POPULARITY" | "DISTANCE";
}): Promise<PlaceLite[]> {
  const data = await postJson<{ places: PlaceLite[] }>("/api/places/nearby", {
    lat: params.origin.lat,
    lng: params.origin.lng,
    radiusMeters: params.radiusMeters,
    includedTypes: params.includedTypes,
    rank: params.rank,
  });
  return data.places;
}

export type PlaceLookup = Map<string, PlaceLite | { error: string }>;

export async function getPlaceDetailsBatch(
  ids: string[],
  cache: SessionCache<PlaceLite> = hydrationCache,
): Promise<PlaceLookup> {
  const result: PlaceLookup = new Map();
  const missing: string[] = [];
  for (const id of ids) {
    const hit = cache.get(id);
    if (hit) result.set(id, hit);
    else missing.push(id);
  }

  for (let i = 0; i < missing.length; i += DETAILS_CHUNK_SIZE) {
    const chunk = missing.slice(i, i + DETAILS_CHUNK_SIZE);
    const data = await postJson<{ places: Record<string, PlaceLite | { error: string }> }>(
      "/api/places/details",
      { ids: chunk },
    );
    for (const [id, value] of Object.entries(data.places)) {
      result.set(id, value);
      if (!("error" in value)) cache.set(id, value);
    }
  }
  return result;
}

export async function searchPlacesText(params: {
  query: string;
  origin: LatLng;
  radiusMeters: number;
  pageToken?: string;
}): Promise<{ places: PlaceLite[]; nextPageToken?: string }> {
  return postJson<{ places: PlaceLite[]; nextPageToken?: string }>("/api/places/search", {
    query: params.query,
    lat: params.origin.lat,
    lng: params.origin.lng,
    radiusMeters: params.radiusMeters,
    pageToken: params.pageToken,
  });
}

export function getPlaceInsights(
  placeId: string,
  cache: SessionCache<PlaceInsights> = insightsCache,
): Promise<PlaceInsights> {
  return cache.getOrCreate(placeId, () =>
    postJson<PlaceInsights>("/api/places/insights", { placeId }),
  );
}

export function refreshPlaceId(id: string): Promise<{ id: string } | { status: "NOT_FOUND" }> {
  return postJson("/api/places/refresh-id", { id });
}

export function photoUrl(photoName: string, maxWidthPx = 800): string {
  return `/api/places/photo?name=${encodeURIComponent(photoName)}&maxWidthPx=${maxWidthPx}`;
}
