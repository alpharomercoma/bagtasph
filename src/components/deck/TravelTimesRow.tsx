"use client";

import type { TravelInfo, ModeMetrics } from "@/lib/api/routes-client";
import type { TravelInfoStatus } from "@/hooks/useTravelInfo";
import { Skeleton } from "@/components/ui/skeleton";

function formatMinutes(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  return `${h}h ${min % 60}m`;
}

function ModeCell({ emoji, label, metrics }: { emoji: string; label: string; metrics?: ModeMetrics }) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-0.5">
      <span aria-hidden>{emoji}</span>
      <span className="sr-only">{label}</span>
      {metrics ? (
        <span className="whitespace-nowrap font-mono text-[11px] leading-tight lg:text-xs">
          {metrics.rough ? "~" : ""}
          {formatMinutes(metrics.durationMin)}
          {metrics.estimated && (
            <span className="ml-0.5 text-[9px] uppercase text-muted-foreground lg:text-[10px]">est.</span>
          )}
        </span>
      ) : (
        <span className="font-mono text-[11px] text-muted-foreground lg:text-xs">n/a</span>
      )}
    </div>
  );
}

export function TravelTimesRow({ info, status }: { info?: TravelInfo; status: TravelInfoStatus }) {
  if (status === "loading" || status === "idle") {
    return (
      <div className="flex justify-between gap-2 px-1">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-8 w-12 rounded-md" />
        ))}
      </div>
    );
  }
  if (status === "error" || !info) {
    return <p className="text-center text-xs text-muted-foreground">Travel times unavailable</p>;
  }
  return (
    <div>
      <div className="flex justify-between gap-2 px-1">
        <ModeCell emoji="🚶" label="Walking" metrics={info.walk} />
        <ModeCell emoji="🚲" label="Bicycle" metrics={info.bicycle} />
        <ModeCell emoji="🏍️" label="Motorcycle" metrics={info.twoWheeler} />
        <ModeCell emoji="🚗" label="Car" metrics={info.drive} />
      </div>
      {info.warnings.length > 0 && (
        <p className="mt-1 truncate px-1 text-[9px] text-muted-foreground lg:text-[10px]" title={info.warnings.join(" · ")}>
          ⚠︎ {info.warnings[0]}
        </p>
      )}
    </div>
  );
}
