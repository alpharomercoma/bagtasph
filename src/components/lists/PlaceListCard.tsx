"use client";

import { ExternalLink, MapPinCheck, RotateCcw, Trash2 } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import type { SwipeRecord } from "@/lib/db/db";
import type { PlaceLite, Verdict } from "@/lib/types";

function mapsHref(record: SwipeRecord, place?: PlaceLite): string {
  return place?.googleMapsUri ?? `https://www.google.com/maps/place/?q=place_id:${record.placeId}`;
}

export function PlaceListCard({
  record,
  place,
  loading,
  onMove,
  onDelete,
}: {
  record: SwipeRecord;
  place?: PlaceLite | { error: string };
  loading: boolean;
  onMove: (verdict: Verdict) => void;
  onDelete: () => void;
}) {
  const hydrated = place && !("error" in place) ? place : undefined;
  const notFound = (place && "error" in place && place.error === "NOT_FOUND") || record.gone;

  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3">
      <div className="min-w-0 flex-1">
        {loading ? (
          <div className="space-y-1.5">
            <Skeleton className="h-4 w-36 rounded" />
            <Skeleton className="h-3 w-24 rounded" />
          </div>
        ) : hydrated ? (
          <>
            <p className="truncate font-medium">{hydrated.name}</p>
            <p className="truncate text-xs text-muted-foreground">{hydrated.address}</p>
          </>
        ) : notFound ? (
          <>
            <p className="truncate text-sm text-muted-foreground">
              This place is no longer on Google Maps
            </p>
            <p className="truncate font-mono text-[10px] text-muted-foreground/60">
              {record.placeId}
            </p>
          </>
        ) : (
          <>
            <p className="truncate text-sm text-muted-foreground">Details unavailable right now</p>
            <p className="truncate font-mono text-[10px] text-muted-foreground/60">
              {record.placeId}
            </p>
          </>
        )}
        {record.visitedAt && record.verdict === "visited" && (
          <p className="text-[10px] text-been">
            Visited {new Date(record.visitedAt).toLocaleDateString("en-PH")}
          </p>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-0">
        <a
          href={mapsHref(record, hydrated)}
          target="_blank"
          rel="noreferrer"
          aria-label="Open in Google Maps"
          className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "size-11")}
        >
          <ExternalLink className="size-4" />
        </a>
        {record.verdict === "wishlist" ? (
          <Button
            variant="ghost"
            size="icon"
            className="size-11 text-been"
            aria-label="Napuntahan ko na — mark as visited"
            title="Mark as visited"
            onClick={() => onMove("visited")}
          >
            <MapPinCheck className="size-4" />
          </Button>
        ) : (
          <Button
            variant="ghost"
            size="icon"
            className="size-11 text-want"
            aria-label="Back to Pupuntahan list"
            title="Move back to want-to-go"
            onClick={() => onMove("wishlist")}
          >
            <RotateCcw className="size-4" />
          </Button>
        )}
        <Button
          variant="ghost"
          size="icon"
          className="size-11 text-muted-foreground hover:text-destructive"
          aria-label="Remove from list"
          title="Remove"
          onClick={onDelete}
        >
          <Trash2 className="size-4" />
        </Button>
      </div>
    </div>
  );
}
