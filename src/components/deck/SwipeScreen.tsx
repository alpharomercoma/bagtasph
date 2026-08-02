"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence } from "motion/react";
import { MapPin } from "lucide-react";
import { useStore, type StoreApi } from "zustand";
import { deckStore as defaultDeckStore, type DeckState } from "@/stores/deck-store";
import { useSettingsStore } from "@/stores/settings-store";
import { useGeolocation } from "@/hooks/useGeolocation";
import { useHotkeys } from "@/hooks/useHotkeys";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { photoUrl } from "@/lib/api/places-client";
import type { Verdict } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { BrandStripe } from "@/components/shared/BrandStripe";
import { GoogleAttribution } from "@/components/shared/GoogleAttribution";
import { FilterSheet } from "@/components/filters/FilterSheet";
import { ManualLocationDialog } from "@/components/location/ManualLocationDialog";
import { FilterRail } from "@/components/filters/FilterRail";
import { DeckSearchBar } from "@/components/filters/DeckSearchBar";
import { SwipeCard } from "./SwipeCard";
import { SwipeActionBar } from "./SwipeActionBar";
import { InsightsPanel } from "./InsightsPanel";
import {
  DeckEmptyState,
  DeckErrorState,
  DeckLoadingState,
  LocationDeniedState,
} from "./DeckStates";

export function SwipeScreen({ store = defaultDeckStore }: { store?: StoreApi<DeckState> }) {
  const status = useStore(store, (s) => s.status);
  const cards = useStore(store, (s) => s.cards);
  const origin = useStore(store, (s) => s.origin);
  const errorCode = useStore(store, (s) => s.errorCode);
  const canUndo = useStore(store, (s) => s.lastSwipe !== undefined);
  // replace() migrates labels persisted before the em-dash copy sweep
  const locationLabel = useSettingsStore((s) =>
    s.locationMode === "manual" ? s.manualLocationLabel?.replace(" — ", " · ") : undefined,
  );

  const maxKm = useSettingsStore((s) => s.maxKm);
  const enabledGroupsKey = useSettingsStore((s) => s.enabledGroupIds.join(","));

  const { status: geoStatus, request: requestLocation } = useGeolocation();
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const [exitVerdict, setExitVerdict] = useState<Verdict | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [locationOpen, setLocationOpen] = useState(false);

  // Resolve an origin once: manual location wins, otherwise ask the browser.
  useEffect(() => {
    if (store.getState().status !== "idle") return;
    const settings = useSettingsStore.getState();
    if (settings.locationMode === "manual" && settings.manualLocation) {
      void store.getState().initDeck(settings.manualLocation);
    } else {
      requestLocation((position) => void store.getState().initDeck(position));
    }
  }, [store, requestLocation]);

  // Prefetch photos for the top three cards.
  useEffect(() => {
    for (const card of cards.slice(0, 3)) {
      if (card.photoName && typeof Image !== "undefined") {
        new Image().src = photoUrl(card.photoName, 800);
      }
    }
  }, [cards]);

  const triggerSwipe = useCallback(
    (verdict: Verdict) => {
      if (store.getState().cards.length === 0) return;
      setExitVerdict(verdict);
      void store.getState().swipe(verdict);
    },
    [store],
  );

  const undo = useCallback(() => void store.getState().undo(), [store]);
  const reinit = useCallback(() => {
    const currentOrigin = store.getState().origin;
    if (currentOrigin) void store.getState().initDeck(currentOrigin);
  }, [store]);

  // Auto-apply distance/category filter changes: re-fetch the deck a beat
  // after the user stops adjusting, so there's nothing to "apply" by hand.
  // Skips the very first render so mounting doesn't trigger a redundant fetch
  // alongside the origin-resolution effect above.
  const filterKey = `${maxKm}:${enabledGroupsKey}`;
  const filterKeyRef = useRef(filterKey);
  useEffect(() => {
    if (filterKeyRef.current === filterKey) return;
    filterKeyRef.current = filterKey;
    const timeout = setTimeout(reinit, 500);
    return () => clearTimeout(timeout);
  }, [filterKey, reinit]);

  useHotkeys({
    ArrowRight: () => triggerSwipe("wishlist"),
    ArrowLeft: () => triggerSwipe("passed"),
    ArrowUp: () => triggerSwipe("visited"),
    ArrowDown: () => triggerSwipe("saved"),
    u: undo,
  });

  const showLocationGate =
    status === "idle" && (geoStatus === "denied" || geoStatus === "unavailable");

  return (
    <div className="flex h-full flex-1 flex-col px-4 pt-3 lg:mx-auto lg:grid lg:w-full lg:max-w-7xl lg:grid-cols-[minmax(260px,320px)_minmax(420px,480px)_minmax(300px,1fr)] lg:grid-rows-[auto_1fr] lg:items-start lg:justify-center lg:gap-x-8 lg:px-8 lg:pt-6">
      <header className="flex items-center justify-between gap-2 pb-3 lg:col-start-2 lg:row-start-1 lg:justify-end">
        <div className="lg:hidden">
          <h1 className="font-display text-2xl font-extrabold lowercase tracking-tight text-primary">
            bagtas
          </h1>
          <BrandStripe className="mt-0.5" />
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="max-w-40 rounded-full"
            onClick={() => setLocationOpen(true)}
          >
            <MapPin className="size-3.5 shrink-0" />
            <span className="truncate text-xs">{locationLabel ?? "Malapit sa 'yo"}</span>
          </Button>
          <FilterSheet open={filtersOpen} onOpenChange={setFiltersOpen} onApply={reinit} />
        </div>
      </header>

      <div className="flex flex-1 flex-col lg:col-start-2 lg:row-start-2">
        <div className="relative min-h-105 w-full flex-1 lg:mx-auto lg:h-[560px] lg:max-h-[calc(100dvh-16rem)] lg:min-h-120 lg:w-105 lg:flex-none">
        {showLocationGate ? (
          <LocationDeniedState onPickCity={() => setLocationOpen(true)} />
        ) : status === "idle" || status === "loading" ? (
          <DeckLoadingState />
        ) : status === "error" ? (
          <DeckErrorState code={errorCode} onRetry={reinit} />
        ) : status === "empty" && cards.length === 0 ? (
          <DeckEmptyState onWidenFilters={() => setFiltersOpen(true)} onRetry={reinit} />
        ) : (
          <AnimatePresence custom={exitVerdict} mode="popLayout">
            {cards.slice(0, 3).map((card, index) => (
              <SwipeCard
                key={card.id}
                card={card}
                index={index}
                origin={origin}
                onSwipe={triggerSwipe}
              />
            ))}
          </AnimatePresence>
        )}
        </div>

        <SwipeActionBar
          onSwipe={triggerSwipe}
          onUndo={undo}
          canUndo={canUndo}
          disabled={cards.length === 0}
        />
        <div aria-hidden className="hidden items-center justify-center gap-3 pb-2 lg:flex">
          {[
            ["←", "hindi"],
            ["↑", "napuntahan"],
            ["↓", "balikan"],
            ["→", "gusto"],
            ["u", "undo"],
          ].map(([key, label]) => (
            <span key={key} className="flex items-center gap-1 text-[11px] text-muted-foreground">
              <kbd className="rounded-md border border-border bg-secondary px-1.5 py-0.5 font-mono">
                {key}
              </kbd>
              {label}
            </span>
          ))}
        </div>
        <GoogleAttribution />
      </div>

      {isDesktop && (
        <>
          <div className="hidden flex-col gap-4 lg:sticky lg:top-6 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:flex lg:max-h-[calc(100dvh-3rem)] lg:overflow-y-auto">
            <FilterRail onApply={reinit} />
            <DeckSearchBar onApply={reinit} />
          </div>
          <div className="hidden lg:sticky lg:top-6 lg:col-start-3 lg:row-span-2 lg:row-start-1 lg:block lg:max-h-[calc(100dvh-3rem)] lg:max-w-md lg:overflow-y-auto">
            <InsightsPanel card={cards[0]} />
          </div>
        </>
      )}

      <ManualLocationDialog
        open={locationOpen}
        onOpenChange={setLocationOpen}
        onLocationChosen={(newOrigin) => void store.getState().initDeck(newOrigin)}
        onUseMyLocation={() =>
          requestLocation((position) => void store.getState().initDeck(position))
        }
      />
    </div>
  );
}
