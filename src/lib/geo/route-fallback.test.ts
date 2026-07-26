import { describe, expect, test } from "vitest";
import { estimateRouteMetricsFallback } from "./route-fallback";

describe("estimateRouteMetricsFallback", () => {
  test("road distance ≈ haversine × 1.3", () => {
    const est = estimateRouteMetricsFallback(10);
    expect(est.drive.distanceKm).toBeCloseTo(13, 5);
    expect(est.walk.distanceKm).toBeCloseTo(13, 5);
  });

  test("durations derive from mode speeds (car 20 km/h, moto 24, walk 4.5)", () => {
    const est = estimateRouteMetricsFallback(10); // 13 road-km
    expect(est.drive.durationMin).toBe(Math.round((13 / 20) * 60)); // 39
    expect(est.twoWheeler.durationMin).toBe(Math.round((13 / 24) * 60)); // 33
    expect(est.walk.durationMin).toBe(Math.round((13 / 4.5) * 60)); // 173
  });
});
