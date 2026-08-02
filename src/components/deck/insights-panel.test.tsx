import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { DeckCard, PlaceInsights } from "@/lib/types";

let mockStatus = "ready";
let mockInsights: PlaceInsights | undefined;

vi.mock("@/hooks/usePlaceInsights", () => ({
  usePlaceInsights: () => ({ status: mockStatus, insights: mockInsights }),
}));

import { InsightsPanel } from "./InsightsPanel";

const card: DeckCard = {
  id: "place-1",
  name: "Kape Kalye",
  address: "123 Maginhawa St, QC",
  lat: 14.64,
  lng: 121.06,
  types: ["cafe"],
  googleMapsUri: "https://maps.google.com/?cid=42",
  distanceKm: 1.2,
  categoryGroupId: "cafes",
};

describe("InsightsPanel", () => {
  it("shows rating, count, and reviews for the top card", () => {
    mockStatus = "ready";
    mockInsights = {
      id: "place-1",
      rating: 4.6,
      userRatingCount: 321,
      editorialSummary: "A cozy corner for book lovers.",
      reviews: [
        { author: "Juan D.", rating: 5, text: "Ang ganda dito!", relativeTime: "2 months ago" },
        { author: "Maria S.", rating: 4, text: "Solid coffee.", relativeTime: "a week ago" },
      ],
    };
    render(<InsightsPanel card={card} />);
    expect(screen.getByText("4.6")).toBeInTheDocument();
    expect(screen.getByText(/321/)).toBeInTheDocument();
    expect(screen.getByText(/cozy corner/i)).toBeInTheDocument();
    expect(screen.getByText("Juan D.")).toBeInTheDocument();
    expect(screen.getByText(/ang ganda dito/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /open in google maps/i })).toHaveAttribute(
      "href",
      "https://maps.google.com/?cid=42",
    );
    expect(screen.getByText(/reviews from google/i)).toBeInTheDocument();
  });

  it("shows a friendly note when a place has no reviews", () => {
    mockStatus = "ready";
    mockInsights = { id: "place-1", reviews: [] };
    render(<InsightsPanel card={card} />);
    expect(screen.getByText(/wala pang reviews/i)).toBeInTheDocument();
  });

  it("renders an empty state without a card", () => {
    mockInsights = undefined;
    render(<InsightsPanel />);
    expect(screen.getByText(/walang naka-focus/i)).toBeInTheDocument();
  });
});
