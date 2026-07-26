export interface LatLng {
  lat: number;
  lng: number;
}

export type Verdict = "wishlist" | "visited" | "passed";

export interface PhotoAttribution {
  displayName: string;
  uri?: string;
}

/**
 * Flattened Google place shape returned by our API proxy.
 * Google Maps content — displayed live, never persisted (ToS §5.4).
 */
export interface PlaceLite {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  types: string[];
  primaryType?: string;
  googleMapsUri: string;
  photoName?: string;
  photoAttributions?: PhotoAttribution[];
}

export interface DeckCard extends PlaceLite {
  distanceKm: number;
  categoryGroupId: string;
}

export interface RouteMetrics {
  distanceKm: number;
  durationMin: number;
}
