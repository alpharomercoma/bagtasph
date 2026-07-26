"use client";

import { Button } from "@/components/ui/button";

function StateShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-border bg-card/50 p-8 text-center">
      {children}
    </div>
  );
}

export function DeckLoadingState() {
  return (
    <StateShell>
      <span className="animate-bounce text-5xl" aria-hidden>
        🛺
      </span>
      <p className="font-display text-lg font-semibold">Hinahanap ang mga pasyalan…</p>
      <p className="text-sm text-muted-foreground">Looking for places near you</p>
    </StateShell>
  );
}

export function DeckEmptyState({
  onWidenFilters,
  onRetry,
}: {
  onWidenFilters: () => void;
  onRetry: () => void;
}) {
  return (
    <StateShell>
      <span className="text-5xl" aria-hidden>
        🌵
      </span>
      <p className="font-display text-lg font-semibold">Walang makita dito</p>
      <p className="text-sm text-muted-foreground">
        You may have swiped everything nearby — or the filters are too tight.
      </p>
      <div className="flex gap-2">
        <Button onClick={onWidenFilters}>Widen filters</Button>
        <Button variant="outline" onClick={onRetry}>
          Try again
        </Button>
      </div>
    </StateShell>
  );
}

export function DeckErrorState({ code, onRetry }: { code?: string; onRetry: () => void }) {
  const quota = code === "QUOTA" || code === "RATE_LIMITED";
  const noKey = code === "NO_API_KEY";
  return (
    <StateShell>
      <span className="text-5xl" aria-hidden>
        {quota ? "⏳" : "🔌"}
      </span>
      <p className="font-display text-lg font-semibold">
        {quota ? "Ubos na muna tayo" : noKey ? "Setup needed" : "May sablay"}
      </p>
      <p className="text-sm text-muted-foreground">
        {quota
          ? "Today's free Google Maps quota is used up. Balik ka na lang mamaya!"
          : noKey
            ? "The server is missing a GOOGLE_MAPS_API_KEY. See the README's self-hosting guide."
            : "Something went wrong while loading places. Check your connection and try again."}
      </p>
      {!quota && !noKey && <Button onClick={onRetry}>Try again</Button>}
    </StateShell>
  );
}

export function LocationDeniedState({ onPickCity }: { onPickCity: () => void }) {
  return (
    <StateShell>
      <span className="text-5xl" aria-hidden>
        🧭
      </span>
      <p className="font-display text-lg font-semibold">Saan ka banda?</p>
      <p className="text-sm text-muted-foreground">
        Location is off — pick a starting point instead. Walang GPS na kailangan.
      </p>
      <Button onClick={onPickCity}>Choose a city</Button>
    </StateShell>
  );
}
