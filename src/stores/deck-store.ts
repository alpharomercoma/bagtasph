import { useStore } from "zustand";
import { createStore, type StoreApi } from "zustand/vanilla";
import { searchNearby, searchPlacesText } from "@/lib/api/places-client";
import { buildDeck } from "@/lib/deck/deck-builder";
import { CATEGORY_GROUPS } from "@/lib/deck/categories";
import { getDb } from "@/lib/db/db";
import { createSwipesRepo, type RecordSwipeInput, type SwipesRepo } from "@/lib/db/swipes-repo";
import type { DeckCard, LatLng, PlaceLite, Verdict } from "@/lib/types";
import { useSettingsStore } from "./settings-store";

export const REFILL_THRESHOLD = 8;

export interface DeckDeps {
  searchNearby: (params: {
    origin: LatLng;
    radiusMeters: number;
    includedTypes: string[];
  }) => Promise<PlaceLite[]>;
  searchText: (params: {
    query: string;
    origin: LatLng;
    radiusMeters: number;
  }) => Promise<PlaceLite[]>;
  repo: {
    recordSwipe(input: RecordSwipeInput): Promise<void>;
    undoSwipe(placeId: string): Promise<void>;
    getSwipedPlaceIds(): Promise<Set<string>>;
  };
  getSettings: () => { maxKm: number; enabledGroupIds: string[]; searchQuery?: string };
}

export type DeckStatus = "idle" | "loading" | "ready" | "empty" | "error";

export interface DeckState {
  status: DeckStatus;
  cards: DeckCard[];
  origin?: LatLng;
  errorCode?: string;
  lastSwipe?: { card: DeckCard; verdict: Verdict };
  initDeck: (origin: LatLng) => Promise<void>;
  swipe: (verdict: Verdict) => Promise<void>;
  undo: () => Promise<void>;
  refill: () => Promise<void>;
}

type Batch = { groupId: string; places: PlaceLite[] };

export function createDeckStore(deps: DeckDeps): StoreApi<DeckState> {
  // All card ids dealt this session — refills must never re-deal them.
  let seenIds = new Set<string>();
  let refilling = false;

  async function fetchBatches(origin: LatLng): Promise<{
    batches: Batch[];
    firstErrorCode?: string;
  }> {
    const { maxKm, enabledGroupIds, searchQuery } = deps.getSettings();
    const radiusMeters = Math.min(maxKm * 1000, 50_000);

    // A free-text query replaces category browsing with one Text Search batch.
    const query = searchQuery?.trim();
    if (query) {
      try {
        const places = await deps.searchText({ query, origin, radiusMeters });
        return { batches: [{ groupId: "search", places }] };
      } catch (e) {
        return { batches: [], firstErrorCode: (e as { code?: string }).code ?? "UNKNOWN" };
      }
    }

    const groups = CATEGORY_GROUPS.filter((g) => enabledGroupIds.includes(g.id));
    const results = await Promise.allSettled(
      groups.map(
        async (g): Promise<Batch> => ({
          groupId: g.id,
          places: await deps.searchNearby({ origin, radiusMeters, includedTypes: g.includedTypes }),
        }),
      ),
    );
    const batches = results
      .filter((r): r is PromiseFulfilledResult<Batch> => r.status === "fulfilled")
      .map((r) => r.value);
    const firstRejection = results.find((r) => r.status === "rejected") as
      | PromiseRejectedResult
      | undefined;
    const firstErrorCode = (firstRejection?.reason as { code?: string } | undefined)?.code;
    return { batches, firstErrorCode: firstErrorCode ?? (firstRejection ? "UNKNOWN" : undefined) };
  }

  return createStore<DeckState>()((set, get) => ({
    status: "idle",
    cards: [],

    async initDeck(origin) {
      set({ status: "loading", origin, errorCode: undefined, lastSwipe: undefined, cards: [] });
      const { maxKm } = deps.getSettings();
      const { batches, firstErrorCode } = await fetchBatches(origin);
      if (batches.length === 0) {
        set({ status: "error", errorCode: firstErrorCode ?? "UNKNOWN" });
        return;
      }
      const excludedPlaceIds = await deps.repo.getSwipedPlaceIds();
      const cards = buildDeck({ batches, origin, maxKm, excludedPlaceIds });
      seenIds = new Set(cards.map((c) => c.id));
      set({ cards, status: cards.length > 0 ? "ready" : "empty" });
    },

    async swipe(verdict) {
      const { cards } = get();
      const card = cards[0];
      if (!card) return;
      set({ cards: cards.slice(1), lastSwipe: { card, verdict } });
      await deps.repo.recordSwipe({
        placeId: card.id,
        verdict,
        coords: { lat: card.lat, lng: card.lng },
      });
      if (get().cards.length <= REFILL_THRESHOLD) void get().refill();
    },

    async undo() {
      const { lastSwipe, cards } = get();
      if (!lastSwipe) return;
      await deps.repo.undoSwipe(lastSwipe.card.id);
      set({ cards: [lastSwipe.card, ...cards], lastSwipe: undefined, status: "ready" });
    },

    async refill() {
      if (refilling) return;
      const { origin, status } = get();
      if (!origin || (status !== "ready" && status !== "empty")) return;
      refilling = true;
      try {
        const { maxKm } = deps.getSettings();
        const { batches } = await fetchBatches(origin);
        const swiped = await deps.repo.getSwipedPlaceIds();
        const excludedPlaceIds = new Set([...swiped, ...seenIds]);
        const fresh = buildDeck({ batches, origin, maxKm, excludedPlaceIds });
        for (const card of fresh) seenIds.add(card.id);
        const cards = [...get().cards, ...fresh];
        set({ cards, status: cards.length > 0 ? "ready" : "empty" });
      } catch {
        // Refill is opportunistic — keep the current deck on failure.
      } finally {
        refilling = false;
      }
    },
  }));
}

let defaultRepo: SwipesRepo | undefined;
function repo(): SwipesRepo {
  defaultRepo ??= createSwipesRepo(getDb());
  return defaultRepo;
}

export const deckStore = createDeckStore({
  searchNearby,
  searchText: searchPlacesText,
  repo: {
    recordSwipe: (input) => repo().recordSwipe(input),
    undoSwipe: (placeId) => repo().undoSwipe(placeId),
    getSwipedPlaceIds: () => repo().getSwipedPlaceIds(),
  },
  getSettings: () => {
    const { maxKm, enabledGroupIds, searchQuery } = useSettingsStore.getState();
    return { maxKm, enabledGroupIds, searchQuery };
  },
});

export function useDeckStore<T>(selector: (state: DeckState) => T): T {
  return useStore(deckStore, selector);
}
