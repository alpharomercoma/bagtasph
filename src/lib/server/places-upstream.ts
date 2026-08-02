import type { LatLng, PlaceInsights, PlaceLite } from "@/lib/types";
import {
  DETAILS_FIELD_MASK,
  INSIGHTS_FIELD_MASK,
  NEARBY_FIELD_MASK,
  REFRESH_FIELD_MASK,
  TEXT_SEARCH_FIELD_MASK,
} from "./field-masks";
import { googleFetch } from "./google-fetch";

const PLACES_BASE = "https://places.googleapis.com/v1";

interface GooglePlace {
  id: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  location?: { latitude: number; longitude: number };
  types?: string[];
  primaryType?: string;
  googleMapsUri?: string;
  photos?: {
    name: string;
    authorAttributions?: { displayName?: string; uri?: string }[];
  }[];
}

export function flattenPlace(g: GooglePlace): PlaceLite {
  const photo = g.photos?.[0];
  return {
    id: g.id,
    name: g.displayName?.text ?? "Unnamed place",
    address: g.formattedAddress ?? "",
    lat: g.location?.latitude ?? 0,
    lng: g.location?.longitude ?? 0,
    types: g.types ?? [],
    primaryType: g.primaryType,
    googleMapsUri: g.googleMapsUri ?? `https://www.google.com/maps/place/?q=place_id:${g.id}`,
    photoName: photo?.name,
    photoAttributions: photo?.authorAttributions?.map((a) => ({
      displayName: a.displayName ?? "Google user",
      uri: a.uri,
    })),
  };
}

export async function searchNearbyUpstream(
  apiKey: string,
  params: {
    center: LatLng;
    radiusMeters: number;
    includedTypes: string[];
    rank?: "POPULARITY" | "DISTANCE";
  },
): Promise<PlaceLite[]> {
  const data = await googleFetch<{ places?: GooglePlace[] }>(`${PLACES_BASE}/places:searchNearby`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask": NEARBY_FIELD_MASK,
    },
    body: JSON.stringify({
      locationRestriction: {
        circle: {
          center: { latitude: params.center.lat, longitude: params.center.lng },
          radius: params.radiusMeters,
        },
      },
      includedTypes: params.includedTypes,
      maxResultCount: 20,
      rankPreference: params.rank ?? "POPULARITY",
      languageCode: "en",
      regionCode: "PH",
    }),
  });
  return (data.places ?? []).map(flattenPlace);
}

export async function searchTextUpstream(
  apiKey: string,
  params: { query: string; center: LatLng; radiusMeters: number; pageToken?: string },
): Promise<{ places: PlaceLite[]; nextPageToken?: string }> {
  const data = await googleFetch<{ places?: GooglePlace[]; nextPageToken?: string }>(
    `${PLACES_BASE}/places:searchText`,
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask": `${TEXT_SEARCH_FIELD_MASK},nextPageToken`,
      },
      // Paging requests must repeat the exact original params alongside pageToken.
      body: JSON.stringify({
        textQuery: params.query,
        locationBias: {
          circle: {
            center: { latitude: params.center.lat, longitude: params.center.lng },
            radius: params.radiusMeters,
          },
        },
        maxResultCount: 20,
        languageCode: "en",
        regionCode: "PH",
        ...(params.pageToken ? { pageToken: params.pageToken } : {}),
      }),
    },
  );
  return { places: (data.places ?? []).map(flattenPlace), nextPageToken: data.nextPageToken };
}

interface GoogleReview {
  rating?: number;
  text?: { text?: string };
  relativePublishTimeDescription?: string;
  publishTime?: string;
  authorAttribution?: { displayName?: string; uri?: string };
}

export async function placeInsightsUpstream(
  apiKey: string,
  placeId: string,
): Promise<PlaceInsights> {
  const data = await googleFetch<{
    id: string;
    rating?: number;
    userRatingCount?: number;
    editorialSummary?: { text?: string };
    reviews?: GoogleReview[];
  }>(`${PLACES_BASE}/places/${placeId}`, {
    headers: {
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask": INSIGHTS_FIELD_MASK,
    },
  });
  return {
    id: data.id,
    rating: data.rating,
    userRatingCount: data.userRatingCount,
    editorialSummary: data.editorialSummary?.text,
    reviews: (data.reviews ?? []).map((r) => ({
      author: r.authorAttribution?.displayName ?? "Google user",
      authorUri: r.authorAttribution?.uri,
      rating: r.rating,
      text: r.text?.text,
      relativeTime: r.relativePublishTimeDescription,
      publishTime: r.publishTime,
    })),
  };
}

export async function placeDetailsUpstream(apiKey: string, placeId: string): Promise<PlaceLite> {
  const data = await googleFetch<GooglePlace>(`${PLACES_BASE}/places/${placeId}`, {
    headers: {
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask": DETAILS_FIELD_MASK,
    },
  });
  return flattenPlace(data);
}

export async function refreshPlaceIdUpstream(
  apiKey: string,
  placeId: string,
): Promise<{ id: string }> {
  return googleFetch<{ id: string }>(`${PLACES_BASE}/places/${placeId}`, {
    headers: {
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask": REFRESH_FIELD_MASK,
    },
  });
}

export async function photoUriUpstream(
  apiKey: string,
  photoName: string,
  maxWidthPx: number,
): Promise<string> {
  const data = await googleFetch<{ photoUri: string }>(
    `${PLACES_BASE}/${photoName}/media?maxWidthPx=${maxWidthPx}&skipHttpRedirect=true&key=${apiKey}`,
  );
  return data.photoUri;
}
