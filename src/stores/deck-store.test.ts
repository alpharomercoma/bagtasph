import { describe, expect, test, vi } from "vitest";
import { createDeckStore, REFILL_THRESHOLD, type DeckDeps } from "./deck-store";
import type { PlaceLite } from "@/lib/types";

const ORIGIN = { lat: 14.6, lng: 121.0 };

function place(id: string, latOffset = 0.01): PlaceLite {
  return {
    id,
    name: `Place ${id}`,
    address: "QC",
    lat: ORIGIN.lat + latOffset,
    lng: ORIGIN.lng,
    types: ["cafe"],
    googleMapsUri: `https://maps.google.com/?q=${id}`,
  };
}

function makeDeps(overrides: Partial<DeckDeps> = {}): DeckDeps {
  return {
    searchNearby: vi.fn().mockResolvedValue([place("a"), place("b"), place("c")]),
    searchText: vi.fn().mockResolvedValue([]),
    repo: {
      recordSwipe: vi.fn().mockResolvedValue(undefined),
      undoSwipe: vi.fn().mockResolvedValue(undefined),
      getSwipedPlaceIds: vi.fn().mockResolvedValue(new Set<string>()),
    },
    getSettings: () => ({ maxKm: 10, enabledGroupIds: ["cafes"] }),
    ...overrides,
  };
}

describe("deck store", () => {
  test("initDeck builds a ready deck from nearby results", async () => {
    const deps = makeDeps();
    const store = createDeckStore(deps);
    await store.getState().initDeck(ORIGIN);
    const s = store.getState();
    expect(s.status).toBe("ready");
    expect(s.cards.map((c) => c.id)).toEqual(["a", "b", "c"]);
    expect(deps.searchNearby).toHaveBeenCalledWith(
      expect.objectContaining({ origin: ORIGIN, radiusMeters: 10_000 }),
    );
  });

  test("initDeck uses text search instead of categories when a query is set", async () => {
    const deps = makeDeps({
      searchText: vi.fn().mockResolvedValue([place("s1"), place("s2", 0.02)]),
      getSettings: () => ({ maxKm: 10, enabledGroupIds: ["cafes"], searchQuery: "karaoke" }),
    });
    const store = createDeckStore(deps);
    await store.getState().initDeck(ORIGIN);
    expect(deps.searchText).toHaveBeenCalledWith({
      query: "karaoke",
      origin: ORIGIN,
      radiusMeters: 10_000,
    });
    expect(deps.searchNearby).not.toHaveBeenCalled();
    expect(store.getState().cards.map((c) => c.id)).toEqual(["s1", "s2"]);
  });

  test("initDeck excludes already-swiped places", async () => {
    const deps = makeDeps({
      repo: {
        recordSwipe: vi.fn(),
        undoSwipe: vi.fn(),
        getSwipedPlaceIds: vi.fn().mockResolvedValue(new Set(["a"])),
      },
    });
    const store = createDeckStore(deps);
    await store.getState().initDeck(ORIGIN);
    expect(store.getState().cards.map((c) => c.id)).toEqual(["b", "c"]);
  });

  test("initDeck with zero results → empty state", async () => {
    const deps = makeDeps({ searchNearby: vi.fn().mockResolvedValue([]) });
    const store = createDeckStore(deps);
    await store.getState().initDeck(ORIGIN);
    expect(store.getState().status).toBe("empty");
  });

  test("initDeck surfaces quota errors when every search fails", async () => {
    const deps = makeDeps({
      searchNearby: vi.fn().mockRejectedValue(Object.assign(new Error("q"), { code: "QUOTA" })),
    });
    const store = createDeckStore(deps);
    await store.getState().initDeck(ORIGIN);
    const s = store.getState();
    expect(s.status).toBe("error");
    expect(s.errorCode).toBe("QUOTA");
  });

  test("swipe records the verdict with the card's coords and pops it", async () => {
    const deps = makeDeps();
    const store = createDeckStore(deps);
    await store.getState().initDeck(ORIGIN);
    await store.getState().swipe("wishlist");
    expect(deps.repo.recordSwipe).toHaveBeenCalledWith({
      placeId: "a",
      verdict: "wishlist",
      coords: { lat: place("a").lat, lng: place("a").lng },
    });
    expect(store.getState().cards.map((c) => c.id)).toEqual(["b", "c"]);
    expect(store.getState().lastSwipe?.card.id).toBe("a");
  });

  test("undo restores the card and deletes the swipe record", async () => {
    const deps = makeDeps();
    const store = createDeckStore(deps);
    await store.getState().initDeck(ORIGIN);
    await store.getState().swipe("passed");
    await store.getState().undo();
    expect(deps.repo.undoSwipe).toHaveBeenCalledWith("a");
    expect(store.getState().cards[0]?.id).toBe("a");
    expect(store.getState().lastSwipe).toBeUndefined();
  });

  test("swiping below the refill threshold fetches more cards without duplicates", async () => {
    const first = Array.from({ length: REFILL_THRESHOLD + 1 }, (_, i) => place(`p${i}`));
    const refillBatch = [place("p0"), place("fresh")]; // p0 already seen
    const searchNearby = vi
      .fn()
      .mockResolvedValueOnce(first)
      .mockResolvedValue(refillBatch);
    const deps = makeDeps({ searchNearby });
    const store = createDeckStore(deps);
    await store.getState().initDeck(ORIGIN);
    await store.getState().swipe("passed"); // drops to threshold → refill
    await vi.waitFor(() => {
      expect(searchNearby.mock.calls.length).toBeGreaterThan(1);
    });
    await vi.waitFor(() => {
      const ids = store.getState().cards.map((c) => c.id);
      expect(ids).toContain("fresh");
      expect(new Set(ids).size).toBe(ids.length);
    });
  });

  test("last swipe on an exhausted deck with no new results → empty", async () => {
    const searchNearby = vi
      .fn()
      .mockResolvedValueOnce([place("only")])
      .mockResolvedValue([place("only")]); // refill returns nothing new
    const deps = makeDeps({ searchNearby });
    const store = createDeckStore(deps);
    await store.getState().initDeck(ORIGIN);
    await store.getState().swipe("wishlist");
    await vi.waitFor(() => {
      expect(store.getState().status).toBe("empty");
    });
  });
});
