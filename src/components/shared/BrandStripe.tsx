import { cn } from "@/lib/utils";

/**
 * Bagtas's signature detail: a thin "sunset over the sea" stripe (mango fading
 * into sea teal), echoing jeepney trim. Used under wordmarks and on panel tops.
 */
export function BrandStripe({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "h-1 w-14 rounded-full bg-gradient-to-r from-been via-primary to-primary/30",
        className,
      )}
    />
  );
}
