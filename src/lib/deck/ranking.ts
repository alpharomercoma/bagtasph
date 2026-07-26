import type { DeckCard } from "@/lib/types";

/**
 * Re-order cards so no more than maxRun consecutive cards share a category
 * group, preserving the incoming (score) order as much as possible.
 */
export function interleaveByGroup(cards: DeckCard[], maxRun: number): DeckCard[] {
  const pool = [...cards];
  const out: DeckCard[] = [];
  while (pool.length > 0) {
    const lastGroup = out.at(-1)?.categoryGroupId;
    let run = 0;
    for (let i = out.length - 1; i >= 0 && out[i].categoryGroupId === lastGroup; i--) run++;

    let pickIndex = 0;
    if (lastGroup !== undefined && run >= maxRun) {
      const alt = pool.findIndex((c) => c.categoryGroupId !== lastGroup);
      if (alt !== -1) pickIndex = alt;
    }
    out.push(pool.splice(pickIndex, 1)[0]);
  }
  return out;
}
