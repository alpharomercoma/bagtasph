import { beforeEach, describe, expect, test } from "vitest";
import { DEFAULT_ENABLED_GROUP_IDS } from "@/lib/deck/categories";
import { useSettingsStore } from "./settings-store";

beforeEach(() => {
  localStorage.clear();
  useSettingsStore.setState(useSettingsStore.getInitialState());
});

describe("settings store", () => {
  test("defaults: NCR region, 10 km, all categories enabled, auto location", () => {
    const s = useSettingsStore.getState();
    expect(s.region).toBe("ncr");
    expect(s.maxKm).toBe(10);
    expect(s.enabledGroupIds).toEqual(DEFAULT_ENABLED_GROUP_IDS);
    expect(s.locationMode).toBe("auto");
  });

  test("toggleGroup disables and re-enables a category", () => {
    useSettingsStore.getState().toggleGroup("cafes");
    expect(useSettingsStore.getState().enabledGroupIds).not.toContain("cafes");
    useSettingsStore.getState().toggleGroup("cafes");
    expect(useSettingsStore.getState().enabledGroupIds).toContain("cafes");
  });

  test("setManualLocation switches locationMode", () => {
    useSettingsStore.getState().setManualLocation({ lat: 10.3, lng: 123.9 }, "Cebu City");
    const s = useSettingsStore.getState();
    expect(s.locationMode).toBe("manual");
    expect(s.manualLocation).toEqual({ lat: 10.3, lng: 123.9 });
    expect(s.manualLocationLabel).toBe("Cebu City");
  });

  test("persists to localStorage under the libot-settings key", () => {
    useSettingsStore.getState().setMaxKm(25);
    const raw = localStorage.getItem("libot-settings");
    expect(raw).toBeTruthy();
    expect(JSON.parse(raw!).state.maxKm).toBe(25);
  });
});
