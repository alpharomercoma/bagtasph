"use client";

import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { GoogleAttribution } from "@/components/shared/GoogleAttribution";
import { getDb } from "@/lib/db/db";
import { createSwipesRepo } from "@/lib/db/swipes-repo";
import type { Verdict } from "@/lib/types";
import { usePlaceHydration } from "@/hooks/usePlaceHydration";
import { PlaceListCard } from "./PlaceListCard";

const TABS: { verdict: Verdict; label: string; emoji: string; empty: string }[] = [
  {
    verdict: "wishlist",
    label: "Pupuntahan",
    emoji: "🧡",
    empty: "Wala pa dito. Swipe right ka muna sa mga gusto mo!",
  },
  {
    verdict: "saved",
    label: "Balikan",
    emoji: "🔖",
    empty: "Wala pa dito. Swipe down to bookmark interesting spots for later.",
  },
  {
    verdict: "visited",
    label: "Napuntahan",
    emoji: "📍",
    empty: "Wala pa dito. Mark places you've been with a swipe up.",
  },
  {
    verdict: "passed",
    label: "Nilaktawan",
    emoji: "🙅",
    empty: "Wala pa dito. Left-swiped places land here.",
  },
];

export function ListsScreen() {
  const [active, setActive] = useState<Verdict>("wishlist");
  const records = useLiveQuery(() => getDb().swipes.toArray(), []);
  const repo = createSwipesRepo(getDb());

  const byVerdict = (verdict: Verdict) =>
    (records ?? [])
      .filter((r) => r.verdict === verdict)
      .sort((a, b) => b.updatedAt - a.updatedAt);

  const activeTab = TABS.find((t) => t.verdict === active)!;
  const activeRecords = byVerdict(active);
  const { lookup, status } = usePlaceHydration(activeRecords.map((r) => r.placeId));

  return (
    <div className="flex w-full flex-1 flex-col gap-3 px-4 pt-3 lg:mx-auto lg:max-w-4xl lg:px-8 lg:pt-6">
      <header className="flex items-center justify-between">
        <h1 className="font-display text-2xl font-extrabold lowercase tracking-tight text-primary">
          listahan
        </h1>
      </header>

      <Tabs value={active} onValueChange={(v) => setActive(v as Verdict)}>
        <TabsList className="w-full lg:max-w-md">
          {TABS.map((tab) => (
            <TabsTrigger key={tab.verdict} value={tab.verdict} className="flex-1 text-xs">
              {tab.emoji} {tab.label} ({byVerdict(tab.verdict).length})
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <div className="flex flex-1 flex-col gap-2 pb-4 lg:grid lg:grid-cols-2 lg:content-start lg:gap-3">
        {records !== undefined && activeRecords.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-3xl border border-dashed border-border p-8 text-center lg:col-span-2">
            <span className="text-4xl" aria-hidden>
              {activeTab.emoji}
            </span>
            <p className="text-sm text-muted-foreground">{activeTab.empty}</p>
          </div>
        ) : (
          activeRecords.map((record) => (
            <PlaceListCard
              key={record.placeId}
              record={record}
              place={lookup?.get(record.placeId)}
              loading={status === "loading"}
              onMove={(verdict) => void repo.moveToVerdict(record.placeId, verdict)}
              onDelete={() => void repo.removeSwipe(record.placeId)}
            />
          ))
        )}
      </div>
      <GoogleAttribution />
    </div>
  );
}
