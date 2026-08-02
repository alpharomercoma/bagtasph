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
      maxKm: 10,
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
    { name: "libot-settings" },
  ),
);
