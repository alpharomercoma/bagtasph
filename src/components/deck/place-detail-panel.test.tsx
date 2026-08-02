import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { DeckCard } from "@/lib/types";

vi.mock("@/hooks/useTravelInfo", () => ({
  useTravelInfo: () => ({
    status: "ready",
    info: {
      walk: { distanceKm: 1.0, durationMin: 12 },
      bicycle: { distanceKm: 1.0, durationMin: 5, estimated: true },
      twoWheeler: { distanceKm: 1.2, durationMin: 6 },
      drive: { distanceKm: 1.2, durationMin: 8 },
      warnings: [],
    },
  }),
}));

import { PlaceDetailPanel } from "./PlaceDetailPanel";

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

describe("PlaceDetailPanel", () => {
  it("shows name, address, distance, and an Open in Google Maps link", () => {
    render(<PlaceDetailPanel card={card} origin={{ lat: 14.63, lng: 121.05 }} />);
    expect(screen.getByText("Kape Kalye")).toBeInTheDocument();
    expect(screen.getByText(/123 Maginhawa St/)).toBeInTheDocument();
    expect(screen.getByText(/1\.2 km/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /open in google maps/i })).toHaveAttribute(
      "href",
      "https://maps.google.com/?cid=42",
    );
  });

  it("keeps travel minutes as single text nodes", () => {
    render(<PlaceDetailPanel card={card} origin={{ lat: 14.63, lng: 121.05 }} />);
    expect(screen.getByText(/12 min/)).toBeInTheDocument();
  });

  it("renders an empty state without a card", () => {
    render(<PlaceDetailPanel />);
    expect(screen.getByText(/walang naka-focus/i)).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });
});
