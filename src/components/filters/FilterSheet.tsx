"use client";

import { useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Slider } from "@/components/ui/slider";
import { CATEGORY_GROUPS } from "@/lib/deck/categories";
import { useSettingsStore } from "@/stores/settings-store";
import { cn } from "@/lib/utils";

export function FilterSheet({
  onApply,
  open,
  onOpenChange,
}: {
  onApply: () => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const maxKm = useSettingsStore((s) => s.maxKm);
  const enabledGroupIds = useSettingsStore((s) => s.enabledGroupIds);
  const setMaxKm = useSettingsStore((s) => s.setMaxKm);
  const toggleGroup = useSettingsStore((s) => s.toggleGroup);
  const [draftKm, setDraftKm] = useState(maxKm);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetTrigger
        render={
          <Button variant="outline" size="icon" aria-label="Filters" className="rounded-full">
            <SlidersHorizontal className="size-4" />
          </Button>
        }
      />
      <SheetContent side="bottom" className="mx-auto max-w-md rounded-t-3xl lg:max-w-lg">
        <SheetHeader>
          <SheetTitle className="font-display">Anong trip mo?</SheetTitle>
          <SheetDescription>Tune what shows up in your deck.</SheetDescription>
        </SheetHeader>

        <div className="space-y-6 px-4 pb-2">
          <div className="space-y-3">
            <div className="flex items-baseline justify-between">
              <label htmlFor="max-km" className="text-sm font-medium">
                How far from you?
              </label>
              <span className="font-mono text-sm text-primary">{draftKm} km</span>
            </div>
            <Slider
              id="max-km"
              min={1}
              max={50}
              step={1}
              value={draftKm}
              onValueChange={(v) => setDraftKm(Array.isArray(v) ? v[0] : v)}
              onValueCommitted={(v) => setMaxKm(Array.isArray(v) ? v[0] : v)}
              aria-label="Maximum distance in kilometers"
            />
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium">Show me</p>
            <div className="flex flex-wrap gap-2">
              {CATEGORY_GROUPS.map((g) => {
                const on = enabledGroupIds.includes(g.id);
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => toggleGroup(g.id)}
                    aria-pressed={on}
                    className={cn(
                      "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                      on
                        ? "border-primary bg-primary/15 text-primary"
                        : "border-border text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {g.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <SheetFooter className="px-4 pb-6">
          <Button
            className="w-full"
            onClick={() => {
              setMaxKm(draftKm);
              onOpenChange(false);
              onApply();
            }}
          >
            Apply filters
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
