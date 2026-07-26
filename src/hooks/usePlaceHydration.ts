"use client";

import { useEffect, useState } from "react";
import { getPlaceDetailsBatch, type PlaceLookup } from "@/lib/api/places-client";

export type HydrationStatus = "idle" | "loading" | "ready" | "error";

/**
 * Rehydrates display data for stored place IDs at render time — Google
 * content can't be persisted, so lists re-fetch through the session cache.
 */
export function usePlaceHydration(ids: string[]): {
  lookup?: PlaceLookup;
  status: HydrationStatus;
} {
  const [result, setResult] = useState<{ key: string; lookup?: PlaceLookup; failed?: boolean }>();
  const key = ids.join(",");

  useEffect(() => {
    if (key === "") return;
    let active = true;
    getPlaceDetailsBatch(key.split(",")).then(
      (lookup) => active && setResult({ key, lookup }),
      () => active && setResult({ key, failed: true }),
    );
    return () => {
      active = false;
    };
  }, [key]);

  if (key === "") return { status: "idle" };
  if (result?.key !== key) return { status: "loading" };
  if (result.failed) return { status: "error" };
  return { lookup: result.lookup, status: "ready" };
}
