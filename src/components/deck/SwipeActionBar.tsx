"use client";

import { Bookmark, Heart, X, MapPinCheck, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Verdict } from "@/lib/types";

export function SwipeActionBar({
  onSwipe,
  onUndo,
  canUndo,
  disabled,
}: {
  onSwipe: (verdict: Verdict) => void;
  onUndo: () => void;
  canUndo: boolean;
  disabled: boolean;
}) {
  return (
    <div className="flex items-center justify-center gap-4 py-3">
      <Button
        variant="outline"
        size="icon"
        className="size-10 rounded-full text-muted-foreground"
        onClick={onUndo}
        disabled={!canUndo || disabled}
        aria-label="Undo last swipe"
        title="Undo (u)"
      >
        <Undo2 className="size-4" />
      </Button>
      <Button
        variant="outline"
        size="icon"
        className="size-14 rounded-full border-2 border-pass text-pass hover:bg-pass/10"
        onClick={() => onSwipe("passed")}
        disabled={disabled}
        aria-label="Hindi, pass on this place"
        title="Pass (←)"
      >
        <X className="size-6" />
      </Button>
      <Button
        variant="outline"
        size="icon"
        className="size-14 rounded-full border-2 border-saved text-saved hover:bg-saved/10"
        onClick={() => onSwipe("saved")}
        disabled={disabled}
        aria-label="Balikan, save for later"
        title="Save for later (↓)"
      >
        <Bookmark className="size-6" />
      </Button>
      <Button
        variant="outline"
        size="icon"
        className="size-14 rounded-full border-2 border-been text-been hover:bg-been/10"
        onClick={() => onSwipe("visited")}
        disabled={disabled}
        aria-label="Napuntahan na, mark as visited"
        title="Been there (↑)"
      >
        <MapPinCheck className="size-6" />
      </Button>
      <Button
        size="icon"
        className="size-16 rounded-full bg-want text-primary-foreground shadow-lg shadow-want/25 hover:bg-want/90"
        onClick={() => onSwipe("wishlist")}
        disabled={disabled}
        aria-label="Gusto ko, save to my list"
        title="Want to go (→)"
      >
        <Heart className="size-7 fill-current" />
      </Button>
    </div>
  );
}
