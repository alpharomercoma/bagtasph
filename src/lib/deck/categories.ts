/**
 * Category groups shown in the filter UI. Each maps to Places API (New)
 * Table A types. This list doubles as the server-side allowlist for
 * /api/places/nearby — keep every type valid for includedTypes.
 */
export interface CategoryGroup {
  id: string;
  label: string;
  labelFil: string;
  includedTypes: string[];
}

export const CATEGORY_GROUPS: CategoryGroup[] = [
  { id: "cafes", label: "Cafés", labelFil: "Kape", includedTypes: ["cafe", "coffee_shop"] },
  {
    id: "food",
    label: "Food trip",
    labelFil: "Kainan",
    includedTypes: ["restaurant", "food_court", "ice_cream_shop", "bakery"],
  },
  { id: "malls", label: "Malls & shops", labelFil: "Mall", includedTypes: ["shopping_mall"] },
  {
    id: "arcades",
    label: "Arcades & games",
    labelFil: "Laro",
    includedTypes: ["video_arcade", "amusement_center", "bowling_alley"],
  },
  {
    id: "parks",
    label: "Parks & outdoors",
    labelFil: "Parke",
    includedTypes: ["park", "garden", "dog_park"],
  },
  {
    id: "museums",
    label: "Museums & art",
    labelFil: "Sining",
    includedTypes: ["museum", "art_gallery", "planetarium", "aquarium"],
  },
  {
    id: "sights",
    label: "Landmarks & sights",
    labelFil: "Tanawin",
    includedTypes: ["tourist_attraction", "historical_landmark", "monument"],
  },
  {
    id: "nightlife",
    label: "Nightlife",
    labelFil: "Gimik",
    includedTypes: ["night_club", "karaoke", "bar", "comedy_club"],
  },
  { id: "movies", label: "Movies", labelFil: "Sine", includedTypes: ["movie_theater"] },
  { id: "wellness", label: "Wellness", labelFil: "Pahinga", includedTypes: ["spa", "massage_spa"] },
  { id: "books", label: "Books", labelFil: "Aklat", includedTypes: ["book_store", "library"] },
];

export const ALL_INCLUDED_TYPES: string[] = [
  ...new Set(CATEGORY_GROUPS.flatMap((g) => g.includedTypes)),
];

// A small curated starting set — first-time users see a focused deck
// (cafés, food, parks) instead of every category firing at once, and widen
// from there via the filter chips.
export const DEFAULT_ENABLED_GROUP_IDS = ["cafes", "food", "parks"];
