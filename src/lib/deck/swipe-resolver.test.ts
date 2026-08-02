import { describe, expect, test } from "vitest";
import { resolveSwipe } from "./swipe-resolver";

const still = { x: 0, y: 0 };

describe("resolveSwipe", () => {
  test("right past distance threshold → wishlist", () => {
    expect(resolveSwipe({ x: 150, y: 10 }, still)).toBe("wishlist");
  });

  test("left past distance threshold → passed", () => {
    expect(resolveSwipe({ x: -150, y: -10 }, still)).toBe("passed");
  });

  test("up past distance threshold → visited", () => {
    expect(resolveSwipe({ x: 10, y: -150 }, still)).toBe("visited");
  });

  test("down past distance threshold → saved (balikan)", () => {
    expect(resolveSwipe({ x: 10, y: 150 }, still)).toBe("saved");
  });

  test("downward flick → saved", () => {
    expect(resolveSwipe({ x: 0, y: 20 }, { x: 0, y: 600 })).toBe("saved");
  });

  test("small offset with low velocity → null (spring back)", () => {
    expect(resolveSwipe({ x: 50, y: 0 }, { x: 100, y: 0 })).toBeNull();
  });

  test("small offset with high velocity flick → triggers", () => {
    expect(resolveSwipe({ x: 20, y: 0 }, { x: 600, y: 0 })).toBe("wishlist");
    expect(resolveSwipe({ x: -20, y: 0 }, { x: -600, y: 0 })).toBe("passed");
    expect(resolveSwipe({ x: 0, y: -20 }, { x: 0, y: -600 })).toBe("visited");
  });

  test("dominant axis wins on diagonal drags", () => {
    expect(resolveSwipe({ x: 120, y: -140 }, still)).toBe("visited");
    expect(resolveSwipe({ x: 140, y: -120 }, still)).toBe("wishlist");
    expect(resolveSwipe({ x: 120, y: 140 }, still)).toBe("saved");
  });
});
