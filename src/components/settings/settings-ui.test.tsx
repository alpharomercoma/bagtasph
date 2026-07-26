import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test } from "vitest";
import { getDb } from "@/lib/db/db";
import { createSwipesRepo } from "@/lib/db/swipes-repo";
import { useSettingsStore } from "@/stores/settings-store";
import { SettingsScreen } from "./SettingsScreen";

const repo = createSwipesRepo(getDb());

beforeEach(async () => {
  await getDb().swipes.clear();
  localStorage.clear();
  useSettingsStore.setState(useSettingsStore.getInitialState());
});

describe("SettingsScreen", () => {
  test("region toggle switches the moto-taxi fare matrix", async () => {
    render(<SettingsScreen />);
    const cebu = screen.getByRole("button", { name: /cebu/i });
    await userEvent.click(cebu);
    expect(useSettingsStore.getState().region).toBe("cebu-cdo");
    expect(cebu).toHaveAttribute("aria-pressed", "true");
  });

  test("clear data wipes swipes after confirmation", async () => {
    await repo.recordSwipe({ placeId: "p1", verdict: "wishlist" });
    render(<SettingsScreen />);
    await userEvent.click(screen.getByRole("button", { name: /clear all data/i }));
    await userEvent.click(await screen.findByRole("button", { name: /yes, delete everything/i }));
    await waitFor(async () => {
      expect(await getDb().swipes.count()).toBe(0);
    });
  });

  test("shows list counts summary", async () => {
    await repo.recordSwipe({ placeId: "a", verdict: "wishlist" });
    await repo.recordSwipe({ placeId: "b", verdict: "visited" });
    render(<SettingsScreen />);
    await screen.findByText(/1 pupuntahan/i);
    await screen.findByText(/1 napuntahan/i);
  });
});
