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

/** A place-ID-only Details request is the free ID-refresh SKU. */
export const REFRESH_FIELD_MASK = "id";

export const ROUTES_FIELD_MASK = "routes.duration,routes.distanceMeters,routes.warnings";
