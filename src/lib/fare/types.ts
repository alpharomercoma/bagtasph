export type Region = "ncr" | "cebu-cdo";

export type VehicleClass = "hatchback" | "sedan" | "suv" | "premium";

export interface RouteMetrics {
  distanceKm: number;
  durationMin: number;
}

export interface FareRange {
  min: number;
  max: number;
}

export interface FareBand {
  /** Band applies up to this cumulative distance; omit for the open-ended last band. */
  uptoKm?: number;
  /** Flat amount covering the whole band (flag-down). */
  flat?: number;
  /** Rate applied per km travelled within the band. */
  perKm?: number;
}

export interface MotoFareEstimate {
  fare: FareRange;
  addOns: { angkasInsurance: number; moveitRideCover: number };
}

export interface CarFareEstimate {
  fare: FareRange;
  /** LTFRB pick-up fare: per driver-approach km, capped — shown as a separate range. */
  pickupFee: FareRange;
}

export interface InDriveFareEstimate {
  fare: FareRange;
  kind: "bid";
}

export interface FareSummary {
  moto?: MotoFareEstimate;
  grab?: CarFareEstimate;
  indrive?: InDriveFareEstimate;
}
