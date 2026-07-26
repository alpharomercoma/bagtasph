"use client";

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence } from "motion/react";
import { MapPin } from "lucide-react";
import { useStore, type StoreApi } from "zustand";
import { deckStore as defaultDeckStore, type DeckState } from "@/stores/deck-store";
import { useSettingsStore } from "@/stores/settings-store";
import { useGeolocation } from "@/hooks/useGeolocation";
import { useHotkeys } from "@/hooks/useHotkeys";
import { photoUrl } from "@/lib/api/places-client";
import type { Verdict } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { GoogleAttribution } from "@/components/shared/GoogleAttribution";
import { FilterSheet } from "@/components/filters/FilterSheet";
import { ManualLocationDialog } from "@/components/location/ManualLocationDialog";
import { SwipeCard } from "./SwipeCard";
import { SwipeActionBar } from "./SwipeActionBar";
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
  const locationLabel = useSettingsStore((s) =>
    s.locationMode === "manual" ? s.manualLocationLabel : undefined,
  );

  const { status: geoStatus, request: requestLocation } = useGeolocation();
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

  useHotkeys({
    ArrowRight: () => triggerSwipe("wishlist"),
    ArrowLeft: () => triggerSwipe("passed"),
    ArrowUp: () => triggerSwipe("visited"),
    u: undo,
  });

  const showLocationGate =
    status === "idle" && (geoStatus === "denied" || geoStatus === "unavailable");

  return (
    <div className="flex h-full flex-1 flex-col px-4 pt-3">
      <header className="flex items-center justify-between gap-2 pb-3">
        <h1 className="font-display text-2xl font-extrabold lowercase tracking-tight text-primary">
          libot
        </h1>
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

      <div className="relative min-h-105 flex-1">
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
      <GoogleAttribution />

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
