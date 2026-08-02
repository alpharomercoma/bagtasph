"use client";

import { useState } from "react";
import { ExternalLink, Star } from "lucide-react";
import { usePlaceInsights } from "@/hooks/usePlaceInsights";
import type { DeckCard, ReviewLite } from "@/lib/types";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { BrandStripe } from "@/components/shared/BrandStripe";
import { cn } from "@/lib/utils";

const CLAMP_CHARS = 220;

function Stars({ rating }: { rating: number }) {
  return (
    <span className="flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {Array.from({ length: 5 }, (_, i) => (
        <Star
          key={i}
          aria-hidden
          className={cn("size-3.5", i < Math.round(rating) ? "fill-been text-been" : "text-border")}
        />
      ))}
    </span>
  );
}

function ReviewItem({ review }: { review: ReviewLite }) {
  const [expanded, setExpanded] = useState(false);
  const long = (review.text?.length ?? 0) > CLAMP_CHARS;
  return (
    <li className="space-y-1.5 border-t border-dashed border-border/80 pt-4 first:border-t-0 first:pt-0">
      <div className="flex items-center justify-between gap-3">
        <span className="truncate text-sm font-semibold">{review.author}</span>
        {review.relativeTime && (
          <span className="shrink-0 text-xs text-muted-foreground">{review.relativeTime}</span>
        )}
      </div>
      {review.rating !== undefined && <Stars rating={review.rating} />}
      {review.text && (
        <p
          className={cn(
            "text-sm leading-relaxed text-muted-foreground",
            !expanded && "line-clamp-4",
          )}
        >
          {review.text}
        </p>
      )}
      {long && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="text-xs font-medium text-primary hover:underline"
        >
          {expanded ? "Show less" : "Show more"}
        </button>
      )}
    </li>
  );
}

/**
 * Desktop companion panel: what people say about the top card. Complements the
 * card (photo, travel, fares) instead of duplicating it.
 */
export function InsightsPanel({ card }: { card?: DeckCard }) {
  const { insights, status } = usePlaceInsights(card?.id);
  const [starFilter, setStarFilter] = useState<number | null>(null);

  if (!card) {
    return (
      <aside
        aria-label="Reviews"
        className="flex h-full min-h-80 flex-col items-center justify-center gap-2 rounded-3xl border border-dashed border-border p-8 text-center"
      >
        <span className="text-4xl" aria-hidden>
          💬
        </span>
        <p className="font-display text-lg font-semibold">Walang naka-focus na lugar</p>
        <p className="text-sm text-muted-foreground">
          Reviews of the top card will show up here while you swipe.
        </p>
      </aside>
    );
  }

  const sorted = [...(insights?.reviews ?? [])].sort((a, b) =>
    (b.publishTime ?? "").localeCompare(a.publishTime ?? ""),
  );
  const starCounts = new Map<number, number>();
  for (const r of sorted) {
    if (r.rating !== undefined) starCounts.set(r.rating, (starCounts.get(r.rating) ?? 0) + 1);
  }
  const visible = starFilter === null ? sorted : sorted.filter((r) => r.rating === starFilter);

  return (
    <aside
      aria-label="Reviews"
      className="flex flex-col gap-5 rounded-3xl border border-border bg-card p-6"
    >
      <div className="space-y-2">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Ano&apos;ng sabi ng mga tao?
        </p>
        <h2 className="font-display text-xl font-bold leading-tight">{card.name}</h2>
        <BrandStripe />
      </div>

      {status === "loading" && (
        <div className="space-y-4">
          <Skeleton className="h-8 w-36 rounded" />
          <Skeleton className="h-20 w-full rounded" />
          <Skeleton className="h-20 w-full rounded" />
        </div>
      )}

      {status === "error" && (
        <p className="text-sm text-muted-foreground">Reviews unavailable right now.</p>
      )}

      {status === "ready" && insights && (
        <>
          {insights.rating !== undefined ? (
            <div className="flex items-baseline gap-3">
              <span className="font-display text-4xl font-extrabold">{insights.rating}</span>
              <div className="space-y-1">
                <Stars rating={insights.rating} />
                {insights.userRatingCount !== undefined && (
                  <p className="text-xs text-muted-foreground">
                    {insights.userRatingCount.toLocaleString("en-PH")} ratings
                  </p>
                )}
              </div>
            </div>
          ) : null}

          {insights.editorialSummary && (
            <p className="text-sm leading-relaxed">{insights.editorialSummary}</p>
          )}

          {sorted.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter reviews by stars">
              <button
                type="button"
                aria-pressed={starFilter === null}
                onClick={() => setStarFilter(null)}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                  starFilter === null
                    ? "border-primary bg-primary/15 text-primary"
                    : "border-border text-muted-foreground hover:text-foreground",
                )}
              >
                All
              </button>
              {[5, 4, 3, 2, 1]
                .filter((s) => starCounts.has(s))
                .map((s) => (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={starFilter === s}
                    onClick={() => setStarFilter(starFilter === s ? null : s)}
                    className={cn(
                      "flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors",
                      starFilter === s
                        ? "border-primary bg-primary/15 text-primary"
                        : "border-border text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {s} <Star aria-hidden className="size-3 fill-current" />
                    <span className="sr-only">stars</span> ({starCounts.get(s)})
                  </button>
                ))}
            </div>
          )}

          {visible.length > 0 ? (
            <ul className="space-y-4">
              {visible.map((review, i) => (
                <ReviewItem key={`${review.author}-${i}`} review={review} />
              ))}
            </ul>
          ) : sorted.length > 0 ? (
            <p className="text-sm text-muted-foreground">No reviews with that rating here.</p>
          ) : (
            <p className="text-sm text-muted-foreground">Wala pang reviews dito. Ikaw na ang mauna?</p>
          )}

          <p className="text-[10px] text-muted-foreground">
            Google&apos;s top reviews, newest shown first
          </p>
        </>
      )}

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
