import type { Region } from "@/lib/fare/types";

export interface CityPreset {
  label: string;
  lat: number;
  lng: number;
  /** Which LTFRB moto-taxi fare matrix applies. */
  region: Region;
}

export const CITY_PRESETS: CityPreset[] = [
  { label: "Manila · Luneta", lat: 14.5826, lng: 120.9787, region: "ncr" },
  { label: "Quezon City · Katipunan", lat: 14.639, lng: 121.0743, region: "ncr" },
  { label: "Makati · Ayala", lat: 14.5567, lng: 121.0235, region: "ncr" },
  { label: "Taguig · BGC", lat: 14.5507, lng: 121.0459, region: "ncr" },
  { label: "Pasig · Ortigas", lat: 14.5869, lng: 121.0614, region: "ncr" },
  { label: "Cebu City · IT Park", lat: 10.3308, lng: 123.9054, region: "cebu-cdo" },
  { label: "Cagayan de Oro · Divisoria", lat: 8.4772, lng: 124.6459, region: "cebu-cdo" },
  { label: "Davao · Roxas Ave", lat: 7.0736, lng: 125.611, region: "ncr" },
  { label: "Baguio · Session Road", lat: 16.4119, lng: 120.5933, region: "ncr" },
  { label: "Iloilo · Esplanade", lat: 10.6947, lng: 122.5644, region: "ncr" },
];
