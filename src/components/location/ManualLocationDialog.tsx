"use client";

import { LocateFixed } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { CITY_PRESETS } from "@/lib/geo/city-presets";
import { useSettingsStore } from "@/stores/settings-store";
import type { LatLng } from "@/lib/types";

export function ManualLocationDialog({
  open,
  onOpenChange,
  onLocationChosen,
  onUseMyLocation,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onLocationChosen: (origin: LatLng) => void;
  onUseMyLocation: () => void;
}) {
  const setManualLocation = useSettingsStore((s) => s.setManualLocation);
  const setRegion = useSettingsStore((s) => s.setRegion);
  const setAutoLocation = useSettingsStore((s) => s.setAutoLocation);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm rounded-3xl lg:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display">Saan tayo magsisimula?</DialogTitle>
          <DialogDescription>Pick a starting point for your deck.</DialogDescription>
        </DialogHeader>
        <div className="max-h-72 space-y-1 overflow-y-auto">
          <Button
            variant="secondary"
            className="w-full justify-start gap-2"
            onClick={() => {
              setAutoLocation();
              onOpenChange(false);
              onUseMyLocation();
            }}
          >
            <LocateFixed className="size-4" /> Use my location
          </Button>
          {CITY_PRESETS.map((city) => (
            <Button
              key={city.label}
              variant="ghost"
              className="w-full justify-start"
              onClick={() => {
                const origin = { lat: city.lat, lng: city.lng };
                setManualLocation(origin, city.label);
                setRegion(city.region);
                onOpenChange(false);
                onLocationChosen(origin);
              }}
            >
              {city.label}
            </Button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
