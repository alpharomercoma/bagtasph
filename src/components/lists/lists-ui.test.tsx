import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { getDb } from "@/lib/db/db";
import { createSwipesRepo } from "@/lib/db/swipes-repo";
import { hydrationCache } from "@/lib/cache/caches";
import { ListsScreen } from "./ListsScreen";

const fetchMock = vi.fn();
const repo = createSwipesRepo(getDb());

const NAMES: Record<string, string> = {
  w1: "Kape Kalye",
  v1: "Sunken Garden",
  p1: "Arcade Hub",
};

function detailsResponse(ids: string[]) {
  const places = Object.fromEntries(
    ids.map((id) =>
      id === "gone"
        ? [id, { error: "NOT_FOUND" }]
        : [
            id,
            {
              id,
              name: NAMES[id] ?? `Place ${id}`,
              address: "Katipunan, QC",
              lat: 14.6,
              lng: 121,
              types: ["cafe"],
              googleMapsUri: `https://maps.google.com/?q=${id}`,
            },
          ],
    ),
  );
  return new Response(JSON.stringify({ places }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

beforeEach(async () => {
  await getDb().swipes.clear();
  hydrationCache.clear();
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockReset();
  fetchMock.mockImplementation((_url: string, init: RequestInit) =>
    Promise.resolve(detailsResponse(JSON.parse(String(init.body)).ids)),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ListsScreen", () => {
  test("shows hydrated wishlist places with counts per tab", async () => {
    await repo.recordSwipe({ placeId: "w1", verdict: "wishlist" });
    await repo.recordSwipe({ placeId: "v1", verdict: "visited" });
    await repo.recordSwipe({ placeId: "p1", verdict: "passed" });

    render(<ListsScreen />);
    await screen.findByText("Kape Kalye");
    expect(screen.getByRole("tab", { name: /pupuntahan.*1/i })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /napuntahan.*1/i })).toBeInTheDocument();
  });

  test("switching tabs shows that verdict's places", async () => {
    await repo.recordSwipe({ placeId: "w1", verdict: "wishlist" });
    await repo.recordSwipe({ placeId: "v1", verdict: "visited" });

    render(<ListsScreen />);
    await screen.findByText("Kape Kalye");
    await userEvent.click(screen.getByRole("tab", { name: /napuntahan/i }));
    await screen.findByText("Sunken Garden");
  });

  test("marking a wishlist place visited moves it between lists", async () => {
    await repo.recordSwipe({ placeId: "w1", verdict: "wishlist" });

    render(<ListsScreen />);
    await screen.findByText("Kape Kalye");
    await userEvent.click(screen.getByRole("button", { name: /napuntahan ko na/i }));
    await waitFor(async () => {
      expect((await getDb().swipes.get("w1"))?.verdict).toBe("visited");
    });
  });

  test("delete removes the record", async () => {
    await repo.recordSwipe({ placeId: "w1", verdict: "wishlist" });

    render(<ListsScreen />);
    await screen.findByText("Kape Kalye");
    await userEvent.click(screen.getByRole("button", { name: /remove/i }));
    await waitFor(async () => {
      expect(await getDb().swipes.get("w1")).toBeUndefined();
    });
  });

  test("places Google no longer knows show a fallback with an open-maps link", async () => {
    await repo.recordSwipe({ placeId: "gone", verdict: "wishlist" });

    render(<ListsScreen />);
    await screen.findByText(/no longer on google maps/i);
    const link = screen.getByRole("link", { name: /open in google maps/i });
    expect(link).toHaveAttribute(
      "href",
      "https://www.google.com/maps/place/?q=place_id:gone",
    );
  });

  test("empty wishlist shows the go-swipe nudge", async () => {
    render(<ListsScreen />);
    await screen.findByText(/wala pa dito/i);
  });
});
