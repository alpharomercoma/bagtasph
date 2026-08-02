import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

const setTheme = vi.fn();
let currentTheme = "system";

vi.mock("next-themes", () => ({
  useTheme: () => ({ theme: currentTheme, setTheme }),
}));

import { ThemeToggle } from "./ThemeToggle";

describe("ThemeToggle", () => {
  it("renders three aria-pressed options and marks the active one after mount", async () => {
    currentTheme = "dark";
    render(<ThemeToggle />);
    const light = screen.getByRole("button", { name: /light/i });
    const dark = screen.getByRole("button", { name: /dark/i });
    const system = screen.getByRole("button", { name: /system/i });
    await waitFor(() => expect(dark).toHaveAttribute("aria-pressed", "true"));
    expect(light).toHaveAttribute("aria-pressed", "false");
    expect(system).toHaveAttribute("aria-pressed", "false");
  });

  it("calls setTheme when an option is clicked", async () => {
    currentTheme = "system";
    const user = userEvent.setup();
    render(<ThemeToggle />);
    await user.click(screen.getByRole("button", { name: /dark/i }));
    expect(setTheme).toHaveBeenCalledWith("dark");
  });
});
