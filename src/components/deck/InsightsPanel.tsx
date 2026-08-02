"use client";

import { ExternalLink, Star } from "lucide-react";
import { usePlaceInsights } from "@/hooks/usePlaceInsights";
import type { DeckCard, ReviewLite } from "@/lib/types";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

function Stars({ rating }: { rating: number }) {
  return (
    <span className="flex items-center gap-0.5" aria-label={`${rating} out of 5 stars`}>
      {Array.from({ length: 5 }, (_, i) => (
        <Star
          key={i}
          aria-hidden
          className={cn(
            "size-3.5",
            i < Math.round(rating) ? "fill-been text-been" : "text-border",
          )}
        />
      ))}
    </span>
  );
}

function ReviewItem({ review }: { review: ReviewLite }) {
  return (
    <li className="space-y-1 border-t border-dashed border-border/80 pt-3 first:border-t-0 first:pt-0">
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-sm font-semibold">{review.author}</span>
        {review.relativeTime && (
          <span className="shrink-0 text-xs text-muted-foreground">{review.relativeTime}</span>
        )}
      </div>
      {review.rating !== undefined && <Stars rating={review.rating} />}
      {review.text && (
        <p className="line-clamp-4 text-sm leading-relaxed text-muted-foreground">{review.text}</p>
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

  return (
    <aside
      aria-label="Reviews"
      className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-6"
    >
      <div className="space-y-1">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Ano&apos;ng sabi ng mga tao?
        </p>
        <h2 className="font-display text-xl font-bold leading-tight">{card.name}</h2>
      </div>

      {status === "loading" && (
        <div className="space-y-3">
          <Skeleton className="h-6 w-32 rounded" />
          <Skeleton className="h-16 w-full rounded" />
          <Skeleton className="h-16 w-full rounded" />
        </div>
      )}

      {status === "error" && (
        <p className="text-sm text-muted-foreground">Reviews unavailable right now.</p>
      )}

      {status === "ready" && insights && (
        <>
          {insights.rating !== undefined ? (
            <div className="flex items-baseline gap-2">
              <span className="font-display text-3xl font-extrabold">{insights.rating}</span>
              <div className="space-y-0.5">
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

          {insights.reviews.length > 0 ? (
            <ul className="space-y-3">
              {insights.reviews.slice(0, 4).map((review, i) => (
                <ReviewItem key={i} review={review} />
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">
              Wala pang reviews dito — ikaw na kaya ang mauna?
            </p>
          )}

          <p className="text-[10px] text-muted-foreground">Reviews from Google</p>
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
