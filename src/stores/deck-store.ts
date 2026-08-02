import { useStore } from "zustand";
import { createStore, type StoreApi } from "zustand/vanilla";
import { searchNearby, searchPlacesText } from "@/lib/api/places-client";
import { buildDeck } from "@/lib/deck/deck-builder";
import { CATEGORY_GROUPS } from "@/lib/deck/categories";
import { offsetLatLng } from "@/lib/geo/haversine";
import { getDb } from "@/lib/db/db";
import { createSwipesRepo, type RecordSwipeInput, type SwipesRepo } from "@/lib/db/swipes-repo";
import type { DeckCard, LatLng, PlaceLite, Verdict } from "@/lib/types";
import { useSettingsStore } from "./settings-store";

export const REFILL_THRESHOLD = 8;

export type NearbyRank = "POPULARITY" | "DISTANCE";

export interface DeckDeps {
  searchNearby: (params: {
    origin: LatLng;
    radiusMeters: number;
    includedTypes: string[];
    rank: NearbyRank;
  }) => Promise<PlaceLite[]>;
  searchText: (params: {
    query: string;
    origin: LatLng;
    radiusMeters: number;
    pageToken?: string;
  }) => Promise<{ places: PlaceLite[]; nextPageToken?: string }>;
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

/**
 * Nearby Search (New) returns at most 20 places per query with no pagination,
 * so each refill "tier" varies the query geometry to surface a fresh set:
 * tier 0 = origin/POPULARITY, tier 1 = origin/DISTANCE, tiers 2-5 = half-radius
 * rings centered N/E/S/W of the origin (still inside the maxKm circle).
 */
export const MAX_NEARBY_TIERS = 6;

function tierQuery(
  origin: LatLng,
  radiusMeters: number,
  tier: number,
): { center: LatLng; radiusMeters: number; rank: NearbyRank } {
  if (tier === 0) return { center: origin, radiusMeters, rank: "POPULARITY" };
  if (tier === 1) return { center: origin, radiusMeters, rank: "DISTANCE" };
  const bearingDeg = (tier - 2) * 90;
  return {
    center: offsetLatLng(origin, bearingDeg, radiusMeters / 2),
    radiusMeters: radiusMeters / 2,
    rank: "POPULARITY",
  };
}

export function createDeckStore(deps: DeckDeps): StoreApi<DeckState> {
  // All card ids dealt this session — refills must never re-deal them.
  let seenIds = new Set<string>();
  let refilling = false;
  // Next nearby tier to fetch, and the Text Search continuation token.
  let nearbyTier = 0;
  let searchPageToken: string | undefined;
  let searchExhausted = false;

  async function fetchBatches(
    origin: LatLng,
    tier: number,
  ): Promise<{ batches: Batch[]; firstErrorCode?: string }> {
    const { maxKm, enabledGroupIds, searchQuery } = deps.getSettings();
    const radiusMeters = Math.min(maxKm * 1000, 50_000);

    // A free-text query replaces category browsing with one Text Search batch.
    const query = searchQuery?.trim();
    if (query) {
      if (tier > 0 && !searchPageToken) return { batches: [] };
      try {
        const { places, nextPageToken } = await deps.searchText({
          query,
          origin,
          radiusMeters,
          pageToken: tier > 0 ? searchPageToken : undefined,
        });
        searchPageToken = nextPageToken;
        if (!nextPageToken) searchExhausted = true;
        return { batches: [{ groupId: "search", places }] };
      } catch (e) {
        return { batches: [], firstErrorCode: (e as { code?: string }).code ?? "UNKNOWN" };
      }
    }

    const { center, radiusMeters: tierRadius, rank } = tierQuery(origin, radiusMeters, tier);
    const groups = CATEGORY_GROUPS.filter((g) => enabledGroupIds.includes(g.id));
    const results = await Promise.allSettled(
      groups.map(
        async (g): Promise<Batch> => ({
          groupId: g.id,
          places: await deps.searchNearby({
            origin: center,
            radiusMeters: tierRadius,
            includedTypes: g.includedTypes,
            rank,
          }),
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
      nearbyTier = 0;
      searchPageToken = undefined;
      searchExhausted = false;
      const { maxKm } = deps.getSettings();
      const { batches, firstErrorCode } = await fetchBatches(origin, 0);
      nearbyTier = 1;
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
      const searchMode = Boolean(deps.getSettings().searchQuery?.trim());
      refilling = true;
      let lastErrorCode: string | undefined;
      try {
        const { maxKm } = deps.getSettings();
        const swiped = await deps.repo.getSwipedPlaceIds();
        // Walk tiers until one yields unseen places or the pool is exhausted.
        while (searchMode ? !searchExhausted : nearbyTier < MAX_NEARBY_TIERS) {
          const tier = nearbyTier;
          nearbyTier += 1;
          const { batches, firstErrorCode } = await fetchBatches(origin, tier);
          if (firstErrorCode) lastErrorCode = firstErrorCode;
          const excludedPlaceIds = new Set([...swiped, ...seenIds]);
          const fresh = buildDeck({ batches, origin, maxKm, excludedPlaceIds });
          if (fresh.length === 0) continue;
          for (const card of fresh) seenIds.add(card.id);
          const cards = [...get().cards, ...fresh];
          set({ cards, status: cards.length > 0 ? "ready" : "empty" });
          return;
        }
        if (get().cards.length === 0) {
          // Every tier came back empty. If that's because upstream calls were
          // failing (quota, network), say so — don't tell the user they've
          // "swiped everything" when the real cause is a stalled fetch.
          set(
            lastErrorCode
              ? { status: "error", errorCode: lastErrorCode }
              : { status: "empty" },
          );
        }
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
