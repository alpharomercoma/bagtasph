import { describe, expect, test } from "vitest";
import { buildDeck } from "./deck-builder";
import { CATEGORY_GROUPS, ALL_INCLUDED_TYPES } from "./categories";
import type { PlaceLite } from "@/lib/types";

const ORIGIN = { lat: 14.6, lng: 121.0 };

// ~1.1 km per 0.01° latitude; build places at increasing distance from origin
function place(id: string, latOffset: number): PlaceLite {
  return {
    id,
    name: `Place ${id}`,
    address: "Somewhere, Metro Manila",
    lat: ORIGIN.lat + latOffset,
    lng: ORIGIN.lng,
    types: ["cafe"],
    googleMapsUri: `https://maps.google.com/?q=${id}`,
  };
}

describe("buildDeck", () => {
  test("dedupes places appearing in multiple category batches (first wins)", () => {
    const deck = buildDeck({
      batches: [
        { groupId: "cafes", places: [place("a", 0.01)] },
        { groupId: "malls", places: [place("a", 0.01), place("b", 0.02)] },
      ],
      origin: ORIGIN,
      maxKm: 10,
      excludedPlaceIds: new Set(),
    });
    expect(deck.map((c) => c.id).sort()).toEqual(["a", "b"]);
    expect(deck.find((c) => c.id === "a")?.categoryGroupId).toBe("cafes");
  });

  test("drops already-swiped placeIds", () => {
    const deck = buildDeck({
      batches: [{ groupId: "cafes", places: [place("a", 0.01), place("b", 0.02)] }],
      origin: ORIGIN,
      maxKm: 10,
      excludedPlaceIds: new Set(["a"]),
    });
    expect(deck.map((c) => c.id)).toEqual(["b"]);
  });

  test("computes distance and filters out places beyond maxKm", () => {
    const deck = buildDeck({
      batches: [
        { groupId: "cafes", places: [place("near", 0.01), place("far", 0.2)] }, // ~1.1 km vs ~22 km
      ],
      origin: ORIGIN,
      maxKm: 5,
      excludedPlaceIds: new Set(),
    });
    expect(deck.map((c) => c.id)).toEqual(["near"]);
    expect(deck[0].distanceKm).toBeGreaterThan(0.9);
    expect(deck[0].distanceKm).toBeLessThan(1.5);
  });

  test("ranks popular-and-near above unpopular-and-far", () => {
    // "top" is rank 0 in its batch and near; "tail" is last rank and far
    const deck = buildDeck({
      batches: [
        {
          groupId: "cafes",
          places: [place("top", 0.005), place("mid", 0.02), place("tail", 0.06)],
        },
      ],
      origin: ORIGIN,
      maxKm: 10,
      excludedPlaceIds: new Set(),
    });
    expect(deck[0].id).toBe("top");
    expect(deck[deck.length - 1].id).toBe("tail");
  });

  test("interleaves category groups: no more than 3 consecutive cards of one group", () => {
    const cafes = Array.from({ length: 8 }, (_, i) => place(`c${i}`, 0.001 * (i + 1)));
    const parks = Array.from({ length: 4 }, (_, i) => place(`p${i}`, 0.03 + 0.001 * i));
    const deck = buildDeck({
      batches: [
        { groupId: "cafes", places: cafes },
        { groupId: "parks", places: parks },
      ],
      origin: ORIGIN,
      maxKm: 10,
      excludedPlaceIds: new Set(),
    });
    let run = 1;
    for (let i = 1; i < deck.length; i++) {
      run = deck[i].categoryGroupId === deck[i - 1].categoryGroupId ? run + 1 : 1;
      expect(run).toBeLessThanOrEqual(3);
    }
  });

  test("caps the deck at deckSize (default 50)", () => {
    const many = Array.from({ length: 70 }, (_, i) => place(`x${i}`, 0.0005 * (i + 1)));
    const deck = buildDeck({
      batches: [{ groupId: "cafes", places: many }],
      origin: ORIGIN,
      maxKm: 20,
      excludedPlaceIds: new Set(),
    });
    expect(deck.length).toBe(50);
  });
});

describe("categories", () => {
  test("group ids are unique and every group maps to at least one Google place type", () => {
    const ids = CATEGORY_GROUPS.map((g) => g.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const g of CATEGORY_GROUPS) {
      expect(g.includedTypes.length).toBeGreaterThan(0);
    }
  });

  test("ALL_INCLUDED_TYPES is the deduplicated union of all group types", () => {
    const union = new Set(CATEGORY_GROUPS.flatMap((g) => g.includedTypes));
    expect(new Set(ALL_INCLUDED_TYPES)).toEqual(union);
    expect(ALL_INCLUDED_TYPES).toContain("video_arcade");
    expect(ALL_INCLUDED_TYPES).toContain("cafe");
    expect(ALL_INCLUDED_TYPES).toContain("shopping_mall");
  });
});
