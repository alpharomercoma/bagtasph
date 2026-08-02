import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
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
        {
          author: "Juan D.",
          rating: 5,
          text: "Ang ganda dito!",
          relativeTime: "2 months ago",
          publishTime: "2026-06-01T00:00:00Z",
        },
        {
          author: "Maria S.",
          rating: 4,
          text: "Solid coffee.",
          relativeTime: "a week ago",
          publishTime: "2026-07-25T00:00:00Z",
        },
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
    expect(screen.getByText(/google.s top reviews/i)).toBeInTheDocument();
  });

  it("sorts newest first and filters by star count", async () => {
    mockStatus = "ready";
    mockInsights = {
      id: "place-1",
      rating: 4.5,
      userRatingCount: 10,
      reviews: [
        { author: "Older Five", rating: 5, text: "Luma", publishTime: "2025-01-01T00:00:00Z" },
        { author: "Newest Four", rating: 4, text: "Bago", publishTime: "2026-07-30T00:00:00Z" },
      ],
    };
    const user = userEvent.setup();
    render(<InsightsPanel card={card} />);
    const authors = screen.getAllByText(/Older Five|Newest Four/).map((el) => el.textContent);
    expect(authors[0]).toBe("Newest Four");
    await user.click(screen.getByRole("button", { name: /5.*stars/i }));
    expect(screen.getByText("Older Five")).toBeInTheDocument();
    expect(screen.queryByText("Newest Four")).not.toBeInTheDocument();
  });

  it("expands long review text on Show more", async () => {
    const longText = "Sulit! ".repeat(60).trim();
    mockStatus = "ready";
    mockInsights = {
      id: "place-1",
      reviews: [{ author: "Long Writer", rating: 5, text: longText, publishTime: "2026-01-01T00:00:00Z" }],
    };
    const user = userEvent.setup();
    render(<InsightsPanel card={card} />);
    const para = screen.getByText(longText);
    expect(para.className).toContain("line-clamp-4");
    await user.click(screen.getByRole("button", { name: /show more/i }));
    expect(para.className).not.toContain("line-clamp-4");
    expect(screen.getByRole("button", { name: /show less/i })).toBeInTheDocument();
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
