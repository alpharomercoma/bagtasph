"use client";

import { useMemo } from "react";
import type { TravelInfo } from "@/lib/api/routes-client";
import type { TravelInfoStatus } from "@/hooks/useTravelInfo";
import { estimateAllFares } from "@/lib/fare/fare-engine";
import { loadFareConfig } from "@/lib/fare/fare-config";
import type { FareRange } from "@/lib/fare/types";
import { useSettingsStore } from "@/stores/settings-store";
import { Skeleton } from "@/components/ui/skeleton";

const fareConfig = loadFareConfig();

function pesos(range: FareRange): string {
  return range.min === range.max ? `₱${range.min}` : `₱${range.min}–${range.max}`;
}

function FareLine({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-2 font-mono text-[11px] leading-snug lg:text-xs">
      <span className="truncate text-muted-foreground">{label}</span>
      <span className="whitespace-nowrap">
        {value}
        {note && <span className="ml-1 text-[9px] text-muted-foreground lg:text-[10px]">{note}</span>}
      </span>
    </div>
  );
}

export function FareEstimatesRow({ info, status }: { info?: TravelInfo; status: TravelInfoStatus }) {
  const region = useSettingsStore((s) => s.region);
  const fares = useMemo(() => {
    if (!info) return undefined;
    return estimateAllFares({ moto: info.twoWheeler, car: info.drive, region }, fareConfig);
  }, [info, region]);

  if (status === "loading" || status === "idle") {
    return (
      <div className="space-y-1.5">
        <Skeleton className="h-3.5 w-full rounded" />
        <Skeleton className="h-3.5 w-5/6 rounded" />
        <Skeleton className="h-3.5 w-4/6 rounded" />
      </div>
    );
  }
  if (!fares || (!fares.moto && !fares.grab)) {
    return <p className="text-xs text-muted-foreground">Fare estimates unavailable</p>;
  }

  return (
    <div className="space-y-0.5">
      {fares.moto && (
        <FareLine label="🛵 Angkas · JoyRide · Move It" value={pesos(fares.moto.fare)} />
      )}
      {fares.grab && (
        <FareLine
          label="🚕 Grab · JoyRide Car"
          value={pesos(fares.grab.fare)}
          note={`+pickup ${pesos(fares.grab.pickupFee)}`}
        />
      )}
      {fares.indrive && <FareLine label="🚙 InDrive" value={pesos(fares.indrive.fare)} note="bid" />}
      <p className="pt-0.5 text-[9px] leading-tight text-muted-foreground lg:text-[10px]">
        Estimates · LTFRB fare matrices as of Jul 2026 · surge & traffic vary
      </p>
    </div>
  );
}
