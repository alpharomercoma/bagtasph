import { haversineKm } from "@/lib/geo/haversine";
import { interleaveByGroup } from "./ranking";
import type { DeckCard, LatLng, PlaceLite } from "@/lib/types";

const DEFAULT_DECK_SIZE = 50;
const MAX_GROUP_RUN = 3;

export interface DeckInput {
  batches: { groupId: string; places: PlaceLite[] }[];
  origin: LatLng;
  maxKm: number;
  excludedPlaceIds: Set<string>;
  deckSize?: number;
}

/**
 * Merge per-category Nearby Search batches into one ranked swipe deck.
 * Batch order within a group is Google's POPULARITY ranking, which we blend
 * with distance: score = 0.6·popularityRank + 0.4·normalizedDistance (lower
 * is better).
 */
export function buildDeck(input: DeckInput): DeckCard[] {
  const { batches, origin, maxKm, excludedPlaceIds } = input;
  const deckSize = input.deckSize ?? DEFAULT_DECK_SIZE;

  const seen = new Set<string>();
  const scored: { card: DeckCard; score: number }[] = [];

  for (const batch of batches) {
    batch.places.forEach((place, rank) => {
      if (seen.has(place.id) || excludedPlaceIds.has(place.id)) return;
      seen.add(place.id);

      const distanceKm = haversineKm(origin, { lat: place.lat, lng: place.lng });
      if (distanceKm > maxKm) return;

      const popularityRank = rank / batch.places.length;
      const score = 0.6 * popularityRank + 0.4 * (distanceKm / maxKm);
      scored.push({
        card: { ...place, distanceKm, categoryGroupId: batch.groupId },
        score,
      });
    });
  }

  scored.sort((a, b) => a.score - b.score);
  return interleaveByGroup(
    scored.map((s) => s.card),
    MAX_GROUP_RUN,
  ).slice(0, deckSize);
}
