import { describe, expect, test } from "vitest";
import { haversineKm } from "./haversine";

describe("haversineKm", () => {
  test("zero distance for identical points", () => {
    expect(haversineKm({ lat: 14.5995, lng: 120.9842 }, { lat: 14.5995, lng: 120.9842 })).toBe(0);
  });

  test("1° of latitude ≈ 111.2 km", () => {
    expect(haversineKm({ lat: 0, lng: 0 }, { lat: 1, lng: 0 })).toBeCloseTo(111.2, 0);
  });

  test("0.1° of longitude at Manila's latitude ≈ 10.8 km", () => {
    expect(haversineKm({ lat: 14.6, lng: 120.98 }, { lat: 14.6, lng: 121.08 })).toBeCloseTo(10.8, 1);
  });

  test("Luneta to Quezon Memorial Circle ≈ 10–11 km", () => {
    const d = haversineKm({ lat: 14.5826, lng: 120.9787 }, { lat: 14.651, lng: 121.0493 });
    expect(d).toBeGreaterThan(9.5);
    expect(d).toBeLessThan(11.5);
  });
});
