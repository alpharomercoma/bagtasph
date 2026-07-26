"use client";

import { useEffect } from "react";
import { WifiOff } from "lucide-react";
import { refreshPlaceId } from "@/lib/api/places-client";
import { getDb } from "@/lib/db/db";
import { runStartupMaintenance } from "@/lib/db/maintenance";
import { useOnline } from "@/hooks/useOnline";

/**
 * Client boot shell: runs the daily ToS maintenance (30-day coord sweep,
 * stale place-ID refresh) and shows the offline banner.
 */
export function AppBoot() {
  const online = useOnline();

  useEffect(() => {
    runStartupMaintenance(getDb(), refreshPlaceId).catch(() => {
      // Offline or private mode — maintenance retries next boot.
    });
  }, []);

  if (online) return null;
  return (
    <div className="fixed inset-x-0 top-0 z-50 flex items-center justify-center gap-2 bg-destructive/90 py-1.5 text-xs font-medium text-white backdrop-blur">
      <WifiOff className="size-3.5" /> Offline ka — lists still work, new places won&apos;t load
    </div>
  );
}
