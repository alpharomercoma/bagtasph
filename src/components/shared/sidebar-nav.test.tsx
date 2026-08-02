import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

let pathname = "/";
vi.mock("next/navigation", () => ({
  usePathname: () => pathname,
}));

import { SidebarNav } from "./SidebarNav";

describe("SidebarNav", () => {
  it("marks the active route with aria-current", () => {
    pathname = "/lists";
    render(<SidebarNav />);
    expect(screen.getByRole("link", { name: /listahan/i })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: /settings/i })).not.toHaveAttribute("aria-current");
  });

  it("is a navigation landmark named Primary with all three tabs", () => {
    pathname = "/";
    render(<SidebarNav />);
    const nav = screen.getByRole("navigation", { name: "Primary" });
    expect(nav).toBeInTheDocument();
    expect(screen.getAllByRole("link")).toHaveLength(4); // wordmark + 3 tabs
  });
});
