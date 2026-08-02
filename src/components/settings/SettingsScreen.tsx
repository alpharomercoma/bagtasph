"use client";

import { useRef } from "react";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { Download, Info, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { exportBackup, importBackup } from "@/lib/db/backup";
import { getDb } from "@/lib/db/db";
import type { Region } from "@/lib/fare/types";
import { useSettingsStore } from "@/stores/settings-store";
import { ThemeToggle } from "./ThemeToggle";
import { cn } from "@/lib/utils";

const REGIONS: { value: Region; label: string; detail: string }[] = [
  { value: "ncr", label: "Metro Manila (NCR)", detail: "₱50 base moto fare" },
  { value: "cebu-cdo", label: "Cebu · Cagayan de Oro", detail: "₱20 base moto fare" },
];

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="text-sm font-semibold text-muted-foreground">{children}</h2>;
}

export function SettingsScreen() {
  const region = useSettingsStore((s) => s.region);
  const setRegion = useSettingsStore((s) => s.setRegion);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const counts = useLiveQuery(async () => {
    const swipes = await getDb().swipes.toArray();
    return {
      wishlist: swipes.filter((s) => s.verdict === "wishlist").length,
      saved: swipes.filter((s) => s.verdict === "saved").length,
      visited: swipes.filter((s) => s.verdict === "visited").length,
      passed: swipes.filter((s) => s.verdict === "passed").length,
    };
  }, []);

  async function handleExport() {
    const backup = await exportBackup(getDb());
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bagtas-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Backup downloaded");
  }

  async function handleImport(file: File) {
    try {
      const result = await importBackup(getDb(), JSON.parse(await file.text()));
      toast.success(`Import done: ${result.added} added, ${result.skipped} kept as-is`);
    } catch {
      toast.error("That file isn't a valid Bagtas backup");
    }
  }

  async function handleClear() {
    await getDb().swipes.clear();
    await getDb().kv.clear();
    toast.success("All local data cleared");
  }

  return (
    <div className="flex w-full flex-1 flex-col gap-5 px-4 pt-3 pb-6 lg:mx-auto lg:max-w-2xl lg:px-8 lg:pt-6">
      <h1 className="font-display text-2xl font-extrabold lowercase tracking-tight text-primary">
        settings
      </h1>

      <section className="space-y-2">
        <SectionTitle>Fare region</SectionTitle>
        <p className="text-xs text-muted-foreground">
          Moto-taxi fares follow different LTFRB matrices per region.
        </p>
        <div className="grid grid-cols-2 gap-2">
          {REGIONS.map((r) => (
            <button
              key={r.value}
              type="button"
              aria-pressed={region === r.value}
              onClick={() => setRegion(r.value)}
              className={cn(
                "rounded-2xl border p-3 text-left text-sm transition-colors",
                region === r.value
                  ? "border-primary bg-primary/10"
                  : "border-border hover:border-muted-foreground",
              )}
            >
              <span className="block font-medium">{r.label}</span>
              <span className="block text-xs text-muted-foreground">{r.detail}</span>
            </button>
          ))}
        </div>
      </section>

      <Separator />

      <section className="space-y-2">
        <SectionTitle>Itsura</SectionTitle>
        <p className="text-xs text-muted-foreground">Light, dark, o sumunod sa system mo.</p>
        <ThemeToggle />
      </section>

      <Separator />

      <section className="space-y-2">
        <SectionTitle>Your data</SectionTitle>
        <p className="text-xs text-muted-foreground">
          {counts
            ? `${counts.wishlist} pupuntahan · ${counts.saved} balikan · ${counts.visited} napuntahan · ${counts.passed} nilaktawan. All stored on this device only.`
            : "Everything is stored only on this device."}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={handleExport}>
            <Download className="size-4" /> Export backup
          </Button>
          <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
            <Upload className="size-4" /> Import backup
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            className="hidden"
            aria-label="Import backup file"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleImport(file);
              e.target.value = "";
            }}
          />
          <AlertDialog>
            <AlertDialogTrigger
              render={
                <Button variant="outline" size="sm" className="text-destructive">
                  <Trash2 className="size-4" /> Clear all data
                </Button>
              }
            />
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Burahin lahat?</AlertDialogTitle>
                <AlertDialogDescription>
                  This deletes every swipe, list and note stored in this browser. There&apos;s no undo, so
                  export a backup first if you want to keep them.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={() => void handleClear()}>
                  Yes, delete everything
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </section>

      <Separator />

      <section className="space-y-2">
        <SectionTitle>About</SectionTitle>
        <Link
          href="/about"
          className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "-ml-2")}
        >
          <Info className="size-4" /> About Bagtas, fares & data sources
        </Link>
      </section>
    </div>
  );
}
