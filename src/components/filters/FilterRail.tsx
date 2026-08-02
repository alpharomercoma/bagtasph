"use client";

import { Button } from "@/components/ui/button";
import { FilterControls } from "./FilterControls";

/** Desktop-only always-visible filters — no sheet needed on a big screen. */
export function FilterRail({ onApply }: { onApply: () => void }) {
  return (
    <aside
      aria-label="Filters"
      className="flex flex-col gap-5 rounded-3xl border border-border bg-card p-5"
    >
      <h2 className="font-display text-lg font-bold">Anong trip mo?</h2>
      <FilterControls idPrefix="rail-" />
      <Button size="sm" onClick={onApply}>
        I-refresh ang deck
      </Button>
    </aside>
  );
}
