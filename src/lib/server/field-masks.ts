/**
 * Field masks are server-side constants so a compromised client can never
 * trigger a more expensive Google SKU tier.
 *
 * Nearby stays on the Pro tier (5,000 free calls/month) — adding rating,
 * userRatingCount or opening hours would force Enterprise (1,000 free).
 */
export const NEARBY_FIELD_MASK = [
  "places.id",
  "places.displayName",
  "places.location",
  "places.types",
  "places.primaryType",
  "places.photos",
  "places.formattedAddress",
  "places.googleMapsUri",
].join(",");

/** Place Details hydration for the Lists page — Essentials-priced fields only. */
export const DETAILS_FIELD_MASK = [
  "id",
  "displayName",
  "formattedAddress",
  "location",
  "types",
  "primaryType",
  "photos",
  "googleMapsUri",
].join(",");

/**
 * Ratings + reviews for the desktop insight panel — Enterprise + Atmosphere
 * SKU (1,000 free calls/month). Only ever requested for the top deck card and
 * session-cached client-side, so spend stays bounded.
 */
export const INSIGHTS_FIELD_MASK = [
  "id",
  "rating",
  "userRatingCount",
  "editorialSummary",
  "reviews",
].join(",");

/** Text Search stays on the same Pro-tier field shape as Nearby. */
export const TEXT_SEARCH_FIELD_MASK = NEARBY_FIELD_MASK;

/** A place-ID-only Details request is the free ID-refresh SKU. */
export const REFRESH_FIELD_MASK = "id";

export const ROUTES_FIELD_MASK = "routes.duration,routes.distanceMeters,routes.warnings";
