import { describe, expect, test } from "vitest";
import {
  computePiecewiseFare,
  estimateMotoFare,
  estimateCarFare,
  estimateInDriveFare,
  estimateAllFares,
} from "./fare-engine";
import { loadFareConfig, FareConfigSchema } from "./fare-config";

const cfg = loadFareConfig();
const ncrBands = cfg.motoTaxi.regions.ncr.bands;
const cebuBands = cfg.motoTaxi.regions["cebu-cdo"].bands;

describe("computePiecewiseFare", () => {
  // LTFRB NCR moto-taxi matrix: ₱50 first 2 km, +₱10/km for 2–7 km, +₱15/km beyond
  test.each([
    [0.5, 50],
    [2, 50],
    [2.5, 55],
    [5, 80],
    [7, 100],
    [10, 145],
  ])("NCR moto %f km = ₱%i", (km, expected) => {
    expect(computePiecewiseFare(km, ncrBands)).toBe(expected);
  });

  // Cebu/CDO matrix: ₱20 first 1 km, ₱16/km to 8 km, ₱20/km beyond
  test.each([
    [1, 20],
    [5, 84],
    [8, 132],
    [10, 172],
  ])("Cebu/CDO moto %f km = ₱%i", (km, expected) => {
    expect(computePiecewiseFare(km, cebuBands)).toBe(expected);
  });
});

describe("estimateMotoFare", () => {
  test("NCR 5 km: min ₱80 (no surge), max ₱120 (1.5× surge cap)", () => {
    const f = estimateMotoFare({ distanceKm: 5, durationMin: 12 }, "ncr", cfg);
    expect(f.fare).toEqual({ min: 80, max: 120 });
  });

  test("exposes insurance add-ons (Angkas ₱5, Move It ₱7)", () => {
    const f = estimateMotoFare({ distanceKm: 5, durationMin: 12 }, "ncr", cfg);
    expect(f.addOns).toEqual({ angkasInsurance: 5, moveitRideCover: 7 });
  });

  test("Cebu/CDO region uses the provincial matrix", () => {
    const f = estimateMotoFare({ distanceKm: 1, durationMin: 4 }, "cebu-cdo", cfg);
    expect(f.fare.min).toBe(20);
  });
});

describe("estimateCarFare", () => {
  // Sedan (March 2026): ₱65 base + ₱15/km + ₱2/min
  test("sedan 8 km / 25 min: base ₱235, surged ₱405 (2× on distance+time only)", () => {
    const f = estimateCarFare({ distanceKm: 8, durationMin: 25 }, "sedan", cfg);
    // base: 65 + 120 + 50 = 235; surged: 65 + (120+50)×2 = 405
    expect(f.fare).toEqual({ min: 235, max: 405 });
  });

  test("pickup fee range: sedan ₱26/km capped at 5 km → ₱26–₱130", () => {
    const f = estimateCarFare({ distanceKm: 8, durationMin: 25 }, "sedan", cfg);
    expect(f.pickupFee).toEqual({ min: 26, max: 130 });
  });

  test("premium class uses its own matrix (₱165 + ₱36/km + ₱4/min)", () => {
    const f = estimateCarFare({ distanceKm: 10, durationMin: 20 }, "premium", cfg);
    // base: 165 + 360 + 80 = 605
    expect(f.fare.min).toBe(605);
  });
});

describe("estimateInDriveFare", () => {
  test("recommended bid ≈ sedan matrix, range 1.0–1.25×", () => {
    const f = estimateInDriveFare({ distanceKm: 8, durationMin: 25 }, cfg);
    // recommended = 235; upper = 235 × 1.25 = 293.75 → 294
    expect(f.fare).toEqual({ min: 235, max: 294 });
    expect(f.kind).toBe("bid");
  });
});

describe("estimateAllFares", () => {
  test("uses moto metrics for moto and car metrics for car services", () => {
    const all = estimateAllFares(
      {
        moto: { distanceKm: 5, durationMin: 12 },
        car: { distanceKm: 6, durationMin: 20 },
        region: "ncr",
      },
      cfg,
    );
    expect(all.moto?.fare.min).toBe(80); // 5 km moto
    expect(all.grab?.fare.min).toBe(65 + 15 * 6 + 2 * 20); // 195, 6 km car
    expect(all.indrive?.fare.min).toBe(195);
  });

  test("omits fares whose metrics are missing", () => {
    const all = estimateAllFares(
      { car: { distanceKm: 6, durationMin: 20 }, region: "ncr" },
      cfg,
    );
    expect(all.moto).toBeUndefined();
    expect(all.grab).toBeDefined();
  });

  test("rounds all fares to whole pesos", () => {
    const all = estimateAllFares(
      {
        moto: { distanceKm: 3.33, durationMin: 9 },
        car: { distanceKm: 3.33, durationMin: 9 },
        region: "ncr",
      },
      cfg,
    );
    for (const est of [all.moto, all.grab, all.indrive]) {
      expect(Number.isInteger(est!.fare.min)).toBe(true);
      expect(Number.isInteger(est!.fare.max)).toBe(true);
    }
  });
});

describe("fare config", () => {
  test("bundled config passes schema validation", () => {
    expect(() => loadFareConfig()).not.toThrow();
    expect(cfg.asOf).toBe("2026-07");
  });

  test("schema rejects a config with no fare bands", () => {
    const bad = structuredClone(cfg) as { motoTaxi: { regions: { ncr: { bands: unknown[] } } } };
    bad.motoTaxi.regions.ncr.bands = [];
    expect(() => FareConfigSchema.parse(bad)).toThrow();
  });
});
