"use client";

import { Button } from "@/components/ui/button";
import { BrandStripe } from "@/components/shared/BrandStripe";
import { FilterControls } from "./FilterControls";

/**
 * Desktop-only always-visible filters — no sheet needed on a big screen.
 * Distance and category changes auto-apply a beat after you stop adjusting;
 * the button below is a manual reroll, not a required "apply" step.
 */
export function FilterRail({ onApply }: { onApply: () => void }) {
  return (
    <aside
      aria-label="Filters"
      className="flex flex-col gap-5 rounded-3xl border border-border bg-card p-5"
    >
      <div className="space-y-1.5">
        <h2 className="font-display text-lg font-bold">Anong trip mo?</h2>
        <BrandStripe />
      </div>
      <FilterControls idPrefix="rail-" />
      <Button size="sm" variant="outline" onClick={onApply}>
        Refresh deck
      </Button>
    </aside>
  );
}
