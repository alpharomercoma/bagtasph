"use client";

import { useCallback, useState } from "react";
import type { LatLng } from "@/lib/types";

export type GeoStatus = "idle" | "locating" | "granted" | "denied" | "unavailable";

export function useGeolocation(): {
  status: GeoStatus;
  position?: LatLng;
  request: (onGranted?: (position: LatLng) => void) => void;
} {
  const [state, setState] = useState<{ status: GeoStatus; position?: LatLng }>({
    status: "idle",
  });

  const request = useCallback((onGranted?: (position: LatLng) => void) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setState({ status: "unavailable" });
      return;
    }
    setState({ status: "locating" });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const position = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setState({ status: "granted", position });
        onGranted?.(position);
      },
      (err) => setState({ status: err.code === err.PERMISSION_DENIED ? "denied" : "unavailable" }),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
    );
  }, []);

  return { ...state, request };
}
