import { describe, expect, it } from "vitest";
import { checkContrast } from "../../scripts/contrast-check.mjs";

describe("theme contrast (WCAG AA)", () => {
  it("every token pair passes AA in light and dark modes", () => {
    const { results, failures } = checkContrast();
    expect(results.length).toBeGreaterThan(40);
    expect(
      failures.map((f) => `${f.mode} ${f.fg}/${f.surface} ${f.ratio} < ${f.min}`),
    ).toEqual([]);
  });

  it("checks both modes", () => {
    const { results } = checkContrast();
    const modes = new Set(results.map((r) => r.mode));
    expect(modes).toEqual(new Set(["light", "dark"]));
  });
});
