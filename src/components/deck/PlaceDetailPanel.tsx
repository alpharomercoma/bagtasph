"use client";

import { ExternalLink } from "lucide-react";
import { CATEGORY_GROUPS } from "@/lib/deck/categories";
import { photoUrl } from "@/lib/api/places-client";
import type { DeckCard, LatLng } from "@/lib/types";
import { useTravelInfo } from "@/hooks/useTravelInfo";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { TravelTimesRow } from "./TravelTimesRow";
import { FareEstimatesRow } from "./FareEstimatesRow";

/**
 * Desktop-only companion panel for the top deck card. Reuses the exact
 * travel-info cache key and photo width the card itself uses, so mounting it
 * costs zero extra Google calls.
 */
export function PlaceDetailPanel({ card, origin }: { card?: DeckCard; origin?: LatLng }) {
  const { info, status } = useTravelInfo(card, origin);
  const groupLabel = card
    ? CATEGORY_GROUPS.find((g) => g.id === card.categoryGroupId)?.label
    : undefined;

  if (!card) {
    return (
      <aside
        aria-label="Place details"
        className="flex h-full min-h-80 flex-col items-center justify-center gap-2 rounded-3xl border border-dashed border-border p-8 text-center"
      >
        <span className="text-4xl" aria-hidden>
          🗺️
        </span>
        <p className="font-display text-lg font-semibold">Walang naka-focus na lugar</p>
        <p className="text-sm text-muted-foreground">
          Details of the top card will show up here while you swipe.
        </p>
      </aside>
    );
  }

  return (
    <aside
      aria-label="Place details"
      className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-6"
    >
      {card.photoName && (
        <div className="relative overflow-hidden rounded-2xl">
          {/* eslint-disable-next-line @next/next/no-img-element -- proxy redirect URL, not optimizable */}
          <img
            src={photoUrl(card.photoName, 800)}
            alt={card.name}
            className="aspect-[4/3] w-full object-cover"
          />
          {card.photoAttributions?.[0] && (
            <span className="absolute bottom-1 right-2 max-w-[60%] truncate text-[9px] text-white/70">
              📷 {card.photoAttributions[0].displayName}
            </span>
          )}
        </div>
      )}

      <div className="space-y-1">
        {groupLabel && <Badge variant="secondary">{groupLabel}</Badge>}
        <h2 className="font-display text-2xl font-bold leading-tight">{card.name}</h2>
        <p className="text-sm text-muted-foreground">
          {card.address} · {card.distanceKm.toFixed(1)} km away
        </p>
      </div>

      <TravelTimesRow info={info} status={status} />
      <div className="border-t border-dashed border-border/80" />
      <FareEstimatesRow info={info} status={status} />

      <a
        href={card.googleMapsUri}
        target="_blank"
        rel="noreferrer"
        className={cn(buttonVariants({ variant: "outline" }), "w-full")}
      >
        <ExternalLink className="size-4" /> Open in Google Maps
      </a>
    </aside>
  );
}
