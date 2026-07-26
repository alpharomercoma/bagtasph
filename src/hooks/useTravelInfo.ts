"use client";

import { useEffect, useState } from "react";
import { getTravelInfo, type TravelInfo } from "@/lib/api/routes-client";
import type { DeckCard, LatLng } from "@/lib/types";

export type TravelInfoStatus = "idle" | "loading" | "ready" | "error";

/**
 * Fetches travel times for the active card only. The session cache behind
 * getTravelInfo guarantees one upstream call per place per session.
 */
export function useTravelInfo(
  card: DeckCard | undefined,
  origin: LatLng | undefined,
): { info?: TravelInfo; status: TravelInfoStatus } {
  const [result, setResult] = useState<{ key: string; info?: TravelInfo; failed?: boolean }>();

  const cardId = card?.id;
  const lat = card?.lat;
  const lng = card?.lng;
  const key =
    cardId && origin ? `${origin.lat.toFixed(3)},${origin.lng.toFixed(3)}:${cardId}` : undefined;

  useEffect(() => {
    if (!key || !cardId || lat === undefined || lng === undefined || !origin) return;
    let active = true;
    getTravelInfo(origin, { lat, lng }, cardId).then(
      (info) => active && setResult({ key, info }),
      () => active && setResult({ key, failed: true }),
    );
    return () => {
      active = false;
    };
  }, [key, cardId, lat, lng, origin]);

  if (!key) return { status: "idle" };
  if (result?.key !== key) return { status: "loading" };
  if (result.failed) return { status: "error" };
  return { info: result.info, status: "ready" };
}
