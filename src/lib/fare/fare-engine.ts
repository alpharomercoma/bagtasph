import type { FareConfig } from "./fare-config";
import type {
  CarFareEstimate,
  FareBand,
  FareSummary,
  InDriveFareEstimate,
  MotoFareEstimate,
  Region,
  RouteMetrics,
  VehicleClass,
} from "./types";

const peso = (n: number) => Math.round(n);

export function computePiecewiseFare(distanceKm: number, bands: FareBand[]): number {
  let fare = 0;
  let covered = 0;
  for (const band of bands) {
    const bandEnd = band.uptoKm ?? Infinity;
    if (band.flat !== undefined) {
      fare += band.flat;
    } else if (band.perKm !== undefined) {
      const kmInBand = Math.max(0, Math.min(distanceKm, bandEnd) - covered);
      fare += band.perKm * kmInBand;
    }
    covered = bandEnd;
    if (distanceKm <= bandEnd) break;
  }
  return peso(fare);
}

export function estimateMotoFare(
  metrics: RouteMetrics,
  region: Region,
  cfg: FareConfig,
): MotoFareEstimate {
  const matrix = cfg.motoTaxi.regions[region];
  const base = computePiecewiseFare(metrics.distanceKm, matrix.bands);
  return {
    fare: { min: base, max: peso(base * matrix.surgeCap) },
    addOns: cfg.motoTaxi.addOns,
  };
}

export function estimateCarFare(
  metrics: RouteMetrics,
  vehicleClass: VehicleClass,
  cfg: FareConfig,
): CarFareEstimate {
  const matrix = cfg.tnvs.classes[vehicleClass];
  const variable = matrix.perKm * metrics.distanceKm + matrix.perMin * metrics.durationMin;
  const pickupPerKm = cfg.tnvs.pickup.perKm[vehicleClass];
  return {
    // LTFRB surge cap applies to the distance+time portion only, never the flag-down
    fare: {
      min: peso(matrix.base + variable),
      max: peso(matrix.base + variable * cfg.tnvs.surgeCap),
    },
    pickupFee: { min: peso(pickupPerKm), max: peso(pickupPerKm * cfg.tnvs.pickup.capKm) },
  };
}

export function estimateInDriveFare(
  metrics: RouteMetrics,
  cfg: FareConfig,
): InDriveFareEstimate {
  const recommended = estimateCarFare(metrics, cfg.indrive.basis, cfg).fare.min;
  const [lo, hi] = cfg.indrive.bidRange;
  return {
    fare: { min: peso(recommended * lo), max: peso(recommended * hi) },
    kind: "bid",
  };
}

export function estimateAllFares(
  input: { moto?: RouteMetrics; car?: RouteMetrics; region: Region },
  cfg: FareConfig,
): FareSummary {
  return {
    moto: input.moto ? estimateMotoFare(input.moto, input.region, cfg) : undefined,
    grab: input.car ? estimateCarFare(input.car, "sedan", cfg) : undefined,
    indrive: input.car ? estimateInDriveFare(input.car, cfg) : undefined,
  };
}
