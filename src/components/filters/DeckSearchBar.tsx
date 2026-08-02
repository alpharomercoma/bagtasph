"use client";

import { useState } from "react";
import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSettingsStore } from "@/stores/settings-store";

/**
 * Free-text deck search ("silog", "karaoke", "board game cafe"). A query
 * switches the deck from category browsing to Text Search; clearing it
 * switches back.
 */
export function DeckSearchBar({ onApply }: { onApply: () => void }) {
  const searchQuery = useSettingsStore((s) => s.searchQuery);
  const setSearchQuery = useSettingsStore((s) => s.setSearchQuery);
  const [draft, setDraft] = useState(searchQuery);

  function submit() {
    const query = draft.trim();
    setSearchQuery(query);
    onApply();
  }

  function clear() {
    setDraft("");
    setSearchQuery("");
    onApply();
  }

  return (
    <form
      role="search"
      className="flex items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div className="relative flex-1">
        <Search
          aria-hidden
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          type="search"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Hanap ka? Try 'silog', 'karaoke'…"
          aria-label="Search places"
          className="rounded-full pl-9"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={clear}
            aria-label="Clear search"
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted-foreground hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        )}
      </div>
      <Button type="submit" size="sm" className="rounded-full">
        Hanapin
      </Button>
    </form>
  );
}
