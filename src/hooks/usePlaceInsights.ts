"use client";

import { useEffect, useState } from "react";
import { getPlaceInsights } from "@/lib/api/places-client";
import type { PlaceInsights } from "@/lib/types";

export type PlaceInsightsStatus = "idle" | "loading" | "ready" | "error";

/**
 * Fetches ratings/reviews for the active card only. The session cache behind
 * getPlaceInsights keeps the Enterprise + Atmosphere spend at one call per
 * place per session.
 */
export function usePlaceInsights(placeId: string | undefined): {
  insights?: PlaceInsights;
  status: PlaceInsightsStatus;
} {
  const [result, setResult] = useState<{ key: string; insights?: PlaceInsights; failed?: boolean }>();

  useEffect(() => {
    if (!placeId) return;
    let active = true;
    getPlaceInsights(placeId).then(
      (insights) => active && setResult({ key: placeId, insights }),
      () => active && setResult({ key: placeId, failed: true }),
    );
    return () => {
      active = false;
    };
  }, [placeId]);

  if (!placeId) return { status: "idle" };
  if (result?.key !== placeId) return { status: "loading" };
  if (result.failed) return { status: "error" };
  return { insights: result.insights, status: "ready" };
}
