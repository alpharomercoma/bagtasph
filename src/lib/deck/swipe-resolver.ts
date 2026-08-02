import type { Verdict } from "@/lib/types";

const DISTANCE_THRESHOLD_PX = 100;
const VELOCITY_THRESHOLD_PX_S = 500;

interface Vec2 {
  x: number;
  y: number;
}

/**
 * Decide the swipe verdict from a drag gesture.
 * Right → wishlist, left → passed, up → visited, down → saved (balikan).
 * Returns null when the gesture should spring back.
 */
export function resolveSwipe(offset: Vec2, velocity: Vec2): Verdict | null {
  const horizontal = Math.abs(offset.x) >= Math.abs(offset.y);
  if (horizontal) {
    if (offset.x > DISTANCE_THRESHOLD_PX || velocity.x > VELOCITY_THRESHOLD_PX_S) {
      return "wishlist";
    }
    if (offset.x < -DISTANCE_THRESHOLD_PX || velocity.x < -VELOCITY_THRESHOLD_PX_S) {
      return "passed";
    }
  } else {
    if (offset.y < -DISTANCE_THRESHOLD_PX || velocity.y < -VELOCITY_THRESHOLD_PX_S) {
      return "visited";
    }
    if (offset.y > DISTANCE_THRESHOLD_PX || velocity.y > VELOCITY_THRESHOLD_PX_S) {
      return "saved";
    }
  }
  return null;
}
