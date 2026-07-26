"use client";

import { useState } from "react";
import { photoUrl } from "@/lib/api/places-client";
import type { DeckCard } from "@/lib/types";
import { cn } from "@/lib/utils";

const CATEGORY_EMOJI: Record<string, string> = {
  cafes: "☕",
  food: "🍜",
  malls: "🛍️",
  arcades: "🕹️",
  parks: "🌳",
  museums: "🖼️",
  sights: "🏛️",
  nightlife: "🎤",
  movies: "🎬",
  wellness: "💆",
  books: "📚",
};

export function CardPhoto({ card }: { card: DeckCard }) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const showImage = card.photoName && !failed;
  const attribution = card.photoAttributions?.[0];

  return (
    <div className="relative h-full w-full overflow-hidden bg-accent">
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element -- proxy redirect URL, not optimizable
        <img
          src={photoUrl(card.photoName!, 800)}
          alt={card.name}
          draggable={false}
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={cn(
            "h-full w-full select-none object-cover transition-opacity duration-300",
            loaded ? "opacity-100" : "opacity-0",
          )}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-accent via-card to-background">
          <span className="text-6xl" aria-hidden>
            {CATEGORY_EMOJI[card.categoryGroupId] ?? "📍"}
          </span>
        </div>
      )}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
      {showImage && attribution && (
        <span className="absolute bottom-1 right-2 max-w-[60%] truncate text-[9px] text-white/60">
          📷{" "}
          {attribution.uri ? (
            <a
              href={attribution.uri}
              target="_blank"
              rel="noreferrer"
              className="pointer-events-auto underline"
            >
              {attribution.displayName}
            </a>
          ) : (
            attribution.displayName
          )}
        </span>
      )}
    </div>
  );
}
