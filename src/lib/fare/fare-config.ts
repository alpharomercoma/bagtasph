import { z } from "zod";
import rawConfig from "@/config/fares/fare-config.v1.json";

const FareBandSchema = z
  .object({
    uptoKm: z.number().positive().optional(),
    flat: z.number().nonnegative().optional(),
    perKm: z.number().nonnegative().optional(),
  })
  .refine((b) => b.flat !== undefined || b.perKm !== undefined, {
    message: "band needs a flat amount or a perKm rate",
  });

const RegionMatrixSchema = z.object({
  bands: z.array(FareBandSchema).min(1),
  surgeCap: z.number().min(1),
});

const TnvsClassSchema = z.object({
  base: z.number().nonnegative(),
  perKm: z.number().nonnegative(),
  perMin: z.number().nonnegative(),
});

export const FareConfigSchema = z.object({
  version: z.number(),
  asOf: z.string(),
  sources: z.array(z.string()),
  motoTaxi: z.object({
    regions: z.object({
      ncr: RegionMatrixSchema,
      "cebu-cdo": RegionMatrixSchema,
    }),
    addOns: z.object({
      angkasInsurance: z.number().nonnegative(),
      moveitRideCover: z.number().nonnegative(),
    }),
  }),
  tnvs: z.object({
    classes: z.object({
      hatchback: TnvsClassSchema,
      sedan: TnvsClassSchema,
      suv: TnvsClassSchema,
      premium: TnvsClassSchema,
    }),
    pickup: z.object({
      perKm: z.object({
        hatchback: z.number().nonnegative(),
        sedan: z.number().nonnegative(),
        suv: z.number().nonnegative(),
        premium: z.number().nonnegative(),
      }),
      capKm: z.number().positive(),
    }),
    surgeCap: z.number().min(1),
  }),
  indrive: z.object({
    basis: z.enum(["hatchback", "sedan", "suv", "premium"]),
    bidRange: z.tuple([z.number().min(1), z.number().min(1)]),
  }),
});

export type FareConfig = z.infer<typeof FareConfigSchema>;

export function loadFareConfig(): FareConfig {
  return FareConfigSchema.parse(rawConfig);
}
