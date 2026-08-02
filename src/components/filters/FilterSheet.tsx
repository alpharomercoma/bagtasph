"use client";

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
import { DeckSearchBar } from "./DeckSearchBar";
import { FilterControls } from "./FilterControls";

export function FilterSheet({
  onApply,
  open,
  onOpenChange,
}: {
  onApply: () => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetTrigger
        render={
          <Button
            variant="outline"
            size="icon"
            aria-label="Filters"
            className="rounded-full lg:hidden"
          >
            <SlidersHorizontal className="size-4" />
          </Button>
        }
      />
      <SheetContent side="bottom" className="mx-auto max-w-md rounded-t-3xl">
        <SheetHeader>
          <SheetTitle className="font-display">Anong trip mo?</SheetTitle>
          <SheetDescription>Tune what shows up in your deck.</SheetDescription>
        </SheetHeader>

        <div className="space-y-6 px-4 pb-2">
          <DeckSearchBar
            onApply={() => {
              onOpenChange(false);
              onApply();
            }}
          />
          <FilterControls />
        </div>

        <SheetFooter className="px-4 pb-6">
          <Button
            className="w-full"
            onClick={() => {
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
