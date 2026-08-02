import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { createDeckStore, type DeckDeps } from "@/stores/deck-store";
import type { PlaceLite } from "@/lib/types";
import { SwipeScreen } from "./SwipeScreen";

const ORIGIN = { lat: 14.6, lng: 121.0 };

function place(id: string, name: string, latOffset = 0.01): PlaceLite {
  return {
    id,
    name,
    address: "Katipunan, QC",
    lat: ORIGIN.lat + latOffset,
    lng: ORIGIN.lng,
    types: ["cafe"],
    primaryType: "cafe",
    googleMapsUri: `https://maps.google.com/?q=${id}`,
  };
}

const PLACES = [
  place("a", "Kape Kalye", 0.01),
  place("b", "Arcade Hub", 0.02),
  place("c", "Sunken Garden", 0.03),
  place("d", "Museo Manila", 0.04),
];

const TRAVEL_PAYLOAD = {
  drive: { distanceKm: 6, durationMin: 20, warnings: [] },
  walk: { distanceKm: 5.5, durationMin: 70, warnings: ["beta walk route"] },
  twoWheeler: { distanceKm: 5, durationMin: 12, warnings: [] },
};

const fetchMock = vi.fn();

function makeDeps(overrides: Partial<DeckDeps> = {}): DeckDeps {
  return {
    searchNearby: vi.fn().mockResolvedValue(PLACES),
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

function stubGeolocation() {
  vi.stubGlobal("navigator", {
    ...window.navigator,
    geolocation: {
      getCurrentPosition: (success: PositionCallback) =>
        success({
          coords: { latitude: ORIGIN.lat, longitude: ORIGIN.lng },
        } as GeolocationPosition),
    },
  });
}

beforeEach(() => {
  stubGeolocation();
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
  fetchMock.mockResolvedValue(
    new Response(JSON.stringify(TRAVEL_PAYLOAD), {
      status: 200,
      headers: { "content-type": "application/json" },
    }),
  );
  localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("SwipeScreen", () => {
  test("renders a stack of up to 3 cards with the top place visible", async () => {
    const store = createDeckStore(makeDeps());
    render(<SwipeScreen store={store} />);
    await screen.findByText("Kape Kalye");
    expect(screen.getAllByTestId("swipe-card")).toHaveLength(3);
  });

  test("heart button swipes the top card right (wishlist)", async () => {
    const deps = makeDeps();
    const store = createDeckStore(deps);
    render(<SwipeScreen store={store} />);
    await screen.findByText("Kape Kalye");
    await userEvent.click(screen.getByRole("button", { name: /gusto ko/i }));
    await waitFor(() => {
      expect(deps.repo.recordSwipe).toHaveBeenCalledWith(
        expect.objectContaining({ placeId: "a", verdict: "wishlist" }),
      );
    });
    await screen.findByText("Arcade Hub");
  });

  test("keyboard: ← passes, ↑ marks visited, u undoes", async () => {
    const deps = makeDeps();
    const store = createDeckStore(deps);
    render(<SwipeScreen store={store} />);
    await screen.findByText("Kape Kalye");

    await userEvent.keyboard("{ArrowLeft}");
    await waitFor(() =>
      expect(deps.repo.recordSwipe).toHaveBeenCalledWith(
        expect.objectContaining({ placeId: "a", verdict: "passed" }),
      ),
    );

    await userEvent.keyboard("{ArrowUp}");
    await waitFor(() =>
      expect(deps.repo.recordSwipe).toHaveBeenCalledWith(
        expect.objectContaining({ placeId: "b", verdict: "visited" }),
      ),
    );


    await userEvent.keyboard("u");
    await waitFor(() => expect(deps.repo.undoSwipe).toHaveBeenCalledWith("b"));
    await screen.findByText("Arcade Hub");

    await userEvent.keyboard("{ArrowDown}");
    await waitFor(() =>
      expect(deps.repo.recordSwipe).toHaveBeenCalledWith(
        expect.objectContaining({ placeId: "b", verdict: "saved" }),
      ),
    );
  });

  test("top card shows travel times and LTFRB fare estimates", async () => {
    const store = createDeckStore(makeDeps());
    render(<SwipeScreen store={store} />);
    await screen.findByText("Kape Kalye");
    // twoWheeler 12 min real; bicycle derived from drive 6 km ÷ 14 km/h ≈ 26 min
    await screen.findByText(/12 ?min/);
    await screen.findByText(/26 ?min/);
    // moto NCR 5 km → ₱80–120; car sedan 6 km / 20 min → ₱195 base (Grab + InDrive lines)
    await screen.findByText(/₱80-120/);
    expect((await screen.findAllByText(/₱195/)).length).toBeGreaterThan(0);
    // derived bike labeled as estimate
    expect(screen.getAllByText(/est\./i).length).toBeGreaterThan(0);
  });

  test("empty results show the widen-filters state", async () => {
    const store = createDeckStore(makeDeps({ searchNearby: vi.fn().mockResolvedValue([]) }));
    render(<SwipeScreen store={store} />);
    await screen.findByText(/walang makita/i);
    expect(screen.getByText(/widen/i)).toBeInTheDocument();
  });

  test("quota errors show the over-quota state", async () => {
    const store = createDeckStore(
      makeDeps({
        searchNearby: vi
          .fn()
          .mockRejectedValue(Object.assign(new Error("q"), { code: "QUOTA" })),
      }),
    );
    render(<SwipeScreen store={store} />);
    await screen.findByText(/free google maps quota/i);
  });

  test("google attribution is visible", async () => {
    const store = createDeckStore(makeDeps());
    render(<SwipeScreen store={store} />);
    await screen.findByText(/google maps/i);
  });
});
