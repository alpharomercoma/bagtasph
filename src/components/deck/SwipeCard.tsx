"use client";

import { motion, useMotionValue, useTransform, type PanInfo } from "motion/react";
import { resolveSwipe } from "@/lib/deck/swipe-resolver";
import type { DeckCard, LatLng, Verdict } from "@/lib/types";
import { CATEGORY_GROUPS } from "@/lib/deck/categories";
import { useTravelInfo } from "@/hooks/useTravelInfo";
import { Badge } from "@/components/ui/badge";
import { CardPhoto } from "./CardPhoto";
import { TravelTimesRow } from "./TravelTimesRow";
import { FareEstimatesRow } from "./FareEstimatesRow";

const EXIT_TRANSITION = { duration: 0.3, ease: "easeIn" as const };

const exitVariants = {
  exit: (verdict: Verdict | null) => {
    switch (verdict) {
      case "wishlist":
        return { x: 640, rotate: 18, opacity: 0, transition: EXIT_TRANSITION };
      case "passed":
        return { x: -640, rotate: -18, opacity: 0, transition: EXIT_TRANSITION };
      case "visited":
        return { y: -760, opacity: 0, transition: EXIT_TRANSITION };
      case "saved":
        return { y: 760, opacity: 0, transition: EXIT_TRANSITION };
      default:
        return { opacity: 0, transition: { duration: 0.15 } };
    }
  },
};

function Stamp({
  text,
  className,
  opacity,
}: {
  text: string;
  className: string;
  opacity: ReturnType<typeof useTransform<number, number>>;
}) {
  return (
    <motion.span
      style={{ opacity }}
      className={`pointer-events-none absolute z-10 rotate-[-12deg] rounded-md border-4 bg-background/85 px-3 py-1 font-display text-2xl font-extrabold uppercase tracking-wider backdrop-blur-sm ${className}`}
      aria-hidden
    >
      {text}
    </motion.span>
  );
}

export function SwipeCard({
  card,
  index,
  origin,
  onSwipe,
}: {
  card: DeckCard;
  index: number;
  origin?: LatLng;
  onSwipe: (verdict: Verdict) => void;
}) {
  const isTop = index === 0;
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotate = useTransform(x, [-220, 220], [-12, 12]);
  const wantOpacity = useTransform(x, [40, 140], [0, 1]);
  const passOpacity = useTransform(x, [-140, -40], [1, 0]);
  const beenOpacity = useTransform(y, [-140, -40], [1, 0]);
  const savedOpacity = useTransform(y, [40, 140], [0, 1]);

  const { info, status } = useTravelInfo(isTop ? card : undefined, origin);
  const groupLabel = CATEGORY_GROUPS.find((g) => g.id === card.categoryGroupId)?.label;

  function handleDragEnd(_: unknown, panInfo: PanInfo) {
    const verdict = resolveSwipe(panInfo.offset, panInfo.velocity);
    if (verdict) onSwipe(verdict);
  }

  return (
    <motion.div
      data-testid="swipe-card"
      className="absolute inset-0 touch-none"
      style={{ zIndex: 10 - index, ...(isTop ? { x, y, rotate } : {}) }}
      initial={{ scale: 1 - index * 0.05, y: index * 14, opacity: index === 2 ? 0 : 1 }}
      animate={{ scale: 1 - index * 0.05, y: index * 14, opacity: 1 }}
      variants={exitVariants}
      exit="exit"
      drag={isTop}
      dragSnapToOrigin
      dragElastic={0.9}
      onDragEnd={isTop ? handleDragEnd : undefined}
      whileDrag={{ cursor: "grabbing" }}
    >
      <div className="relative flex h-full w-full flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-2xl shadow-black/10 dark:shadow-black/40">
        {isTop && (
          <>
            <Stamp
              text="Gusto ko!"
              className="left-5 top-8 border-want text-want"
              opacity={wantOpacity}
            />
            <Stamp
              text="Hindi"
              className="right-5 top-8 rotate-[12deg] border-pass text-pass"
              opacity={passOpacity}
            />
            <Stamp
              text="Napuntahan na"
              className="left-1/2 top-1/3 -translate-x-1/2 rotate-[-4deg] border-been text-been"
              opacity={beenOpacity}
            />
            <Stamp
              text="Balikan ko!"
              className="bottom-1/3 left-1/2 -translate-x-1/2 rotate-[4deg] border-saved text-saved"
              opacity={savedOpacity}
            />
          </>
        )}

        <div className="relative h-[54%] shrink-0">
          <CardPhoto card={card} />
          <div className="absolute inset-x-0 bottom-0 space-y-1 p-4">
            {groupLabel && (
              <Badge variant="secondary" className="bg-black/50 text-white backdrop-blur-sm">
                {groupLabel}
              </Badge>
            )}
            <h2 className="font-display text-2xl font-bold leading-tight text-white drop-shadow">
              {card.name}
            </h2>
            <p className="truncate text-xs text-white/80">
              {card.address} · {card.distanceKm.toFixed(1)} km
            </p>
          </div>
        </div>

        <div className="flex flex-1 flex-col justify-evenly gap-3 p-4 pt-3">
          <TravelTimesRow info={info} status={status} />
          <div className="space-y-2.5">
            <div className="border-t border-dashed border-border/80" role="separator" aria-hidden />
            <FareEstimatesRow info={info} status={status} />
          </div>
        </div>
      </div>
    </motion.div>
  );
}
