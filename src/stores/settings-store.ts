import { create } from "zustand";
import { persist } from "zustand/middleware";
import { DEFAULT_ENABLED_GROUP_IDS } from "@/lib/deck/categories";
import type { Region } from "@/lib/fare/types";
import type { LatLng } from "@/lib/types";

interface SettingsState {
  region: Region;
  maxKm: number;
  enabledGroupIds: string[];
  /** Free-text deck query; when set, the deck uses Text Search instead of category browsing. */
  searchQuery: string;
  locationMode: "auto" | "manual";
  manualLocation?: LatLng;
  manualLocationLabel?: string;
  setRegion: (region: Region) => void;
  setMaxKm: (maxKm: number) => void;
  setSearchQuery: (searchQuery: string) => void;
  toggleGroup: (groupId: string) => void;
  setEnabledGroups: (groupIds: string[]) => void;
  setManualLocation: (location: LatLng, label: string) => void;
  setAutoLocation: () => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      region: "ncr",
      // Default to a walkable-plus-tricycle-ride radius. PH city/barangay
      // boundaries are tight (especially in NCR), so a wide default radius
      // surfaces neighboring cities before the user's own; a 3 km start
      // keeps the deck local while still leaving the 1-50 km slider free.
      maxKm: 3,
      enabledGroupIds: DEFAULT_ENABLED_GROUP_IDS,
      locationMode: "auto",
      manualLocation: undefined,
      manualLocationLabel: undefined,
      searchQuery: "",
      setRegion: (region) => set({ region }),
      setMaxKm: (maxKm) => set({ maxKm }),
      setSearchQuery: (searchQuery) => set({ searchQuery }),
      toggleGroup: (groupId) =>
        set((s) => ({
          enabledGroupIds: s.enabledGroupIds.includes(groupId)
            ? s.enabledGroupIds.filter((id) => id !== groupId)
            : [...s.enabledGroupIds, groupId],
        })),
      setEnabledGroups: (groupIds) => set({ enabledGroupIds: groupIds }),
      setManualLocation: (location, label) =>
        set({ locationMode: "manual", manualLocation: location, manualLocationLabel: label }),
      setAutoLocation: () =>
        set({ locationMode: "auto", manualLocation: undefined, manualLocationLabel: undefined }),
    }),
    // Key stays "libot-settings" (pre-rename) so existing users' saved
    // filters/theme aren't orphaned — internal identifier, never user-facing.
    { name: "libot-settings" },
  ),
);
