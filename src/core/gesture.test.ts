import { describe, expect, it } from "vitest";
import { DEFAULTS } from "./defaults";
import {
  cornerOf,
  follow,
  framePageX,
  grabCorner,
  grabOffset,
  grabStart,
  hasMoved,
  hoverCorner,
  peekTarget,
  releaseDuration,
  releaseOutcome,
  simpleGesture,
  smoothVelocity,
  swipeAmount,
  swipeCorner,
  swipeDirection,
  swipeRelease,
  touchIntent,
} from "./gesture";
import { cornerRest, cornerTurned } from "./geometry";

const size = { width: 400, height: 563 };
const W = size.width;
const H = size.height;

describe("grabbing a corner", () => {
  it("grabs on the outer 65 % of the page, by the nearer corner; nearer the spine it's a tap", () => {
    expect(grabCorner({ x: 0.34 * W, y: 10 }, size, DEFAULTS)).toBeNull();
    expect(grabCorner({ x: 0.36 * W, y: 10 }, size, DEFAULTS)).toBe("top");
    expect(grabCorner({ x: W, y: H - 10 }, size, DEFAULTS)).toBe("bottom");
    expect(cornerOf({ x: 0, y: H / 2 }, size)).toBe("bottom");
  });

  it("lifts the grabbed corner by the nudge, and keeps the hand's offset", () => {
    expect(grabStart("top", size, DEFAULTS)).toEqual({ x: W - 8, y: 8 });
    expect(grabStart("bottom", size, DEFAULTS)).toEqual({ x: W - 8, y: H - 8 });
    expect(grabOffset({ x: 380, y: 540 }, "bottom", size)).toEqual({ x: 20, y: 23 });
  });

  it("peeks within 16 % of a corner (and 4 px past the edge), lifting in and away", () => {
    expect(hoverCorner({ x: W - 10, y: 10 }, size, DEFAULTS)).toBe("top");
    expect(hoverCorner({ x: W + 4, y: H - 5 }, size, DEFAULTS)).toBe("bottom");
    expect(hoverCorner({ x: W + 5, y: H - 5 }, size, DEFAULTS)).toBeNull();
    expect(hoverCorner({ x: W - 0.17 * W, y: 5 }, size, DEFAULTS)).toBeNull();
    expect(hoverCorner({ x: W - 5, y: H / 2 }, size, DEFAULTS)).toBeNull();
    expect(peekTarget("top", size, DEFAULTS)).toEqual({ x: W - 40, y: 32 });
    expect(peekTarget("bottom", size, DEFAULTS)).toEqual({ x: W - 40, y: H - 32 });
  });
});

describe("following the hand", () => {
  it("follows 55 % of the way on each move", () => {
    const p = follow({ x: 0, y: 0 }, { x: 100, y: 200 }, DEFAULTS.weight);
    expect(p.x).toBeCloseTo(55);
    expect(p.y).toBeCloseTo(110);
  });

  it("smooths the speed over the last moves", () => {
    expect(smoothVelocity(0, 30, 10)).toBeCloseTo(0.9);
    expect(smoothVelocity(1, 0, 10)).toBeCloseTo(0.7);
    expect(smoothVelocity(0, 10, 0)).toBeCloseTo(3); // dt is at least 1 ms
  });

  it("counts a drag after 4 px, any way", () => {
    expect(hasMoved(4, 0, DEFAULTS)).toBe(false);
    expect(hasMoved(-5, 0, DEFAULTS)).toBe(true);
    // Any way: a corner pulled straight up is a drag too.
    expect(hasMoved(0, -5, DEFAULTS)).toBe(true);
    expect(hasMoved(3, 3, DEFAULTS)).toBe(true);
    expect(hasMoved(2, 3, DEFAULTS)).toBe(false);
  });
});

describe("releasing", () => {
  const release = (x: number, velocity = 0, moved = true) =>
    releaseOutcome({ corner: { x, y: H }, velocity, moved }, size, DEFAULTS);

  it("turns past 20 % of the width, or on a flick; else falls back", () => {
    expect(release(0.19 * W)).toBe("turn");
    expect(release(0.21 * W)).toBe("fall-back");
    expect(release(0.8 * W, -0.46)).toBe("turn");
    expect(release(0.8 * W, -0.44)).toBe("fall-back");
  });

  it("turns a press that never dragged", () => {
    expect(release(W, 0, false)).toBe("turn");
  });

  it("takes 320 ms from the far side, up to 620 ms from the corner's rest", () => {
    expect(releaseDuration(-W, size, DEFAULTS)).toBe(320);
    expect(releaseDuration(W, size, DEFAULTS)).toBe(620);
    expect(releaseDuration(-2 * W, size, DEFAULTS)).toBe(320);
  });
});

describe("a tap or a swipe", () => {
  const press = (over: Partial<Parameters<typeof simpleGesture>[0]>) =>
    simpleGesture(
      { dx: 0, dt: 100, side: 1, x: 200, closed: null, layout: "spread", ...over },
      size,
      DEFAULTS,
    );

  it("turns the way of a swipe: leftward or upward = forward", () => {
    expect(press({ dx: -41 })).toBe(1);
    expect(press({ dx: 41 })).toBe(-1);
    expect(press({ dx: 10, dy: -41 })).toBe(1);
    expect(press({ dx: -10, dy: 41 })).toBe(-1);
    // Mostly vertical but short: a tap, by its side.
    expect(press({ dx: 0, dy: 30, side: -1 })).toBe(-1);
  });

  it("keeps the tapped side (a left tap goes back), and ignores a long press", () => {
    expect(press({ side: -1 })).toBe(-1);
    expect(press({ side: 1 })).toBe(1);
    expect(press({ dt: 500 })).toBe(0);
  });

  it("opens a closed book from either side", () => {
    expect(press({ closed: "front", side: -1 })).toBe(1);
    expect(press({ closed: "back", side: 1 })).toBe(-1);
  });

  it("on one page, a tap near the left goes back", () => {
    expect(press({ layout: "single", x: 0.29 * W })).toBe(-1);
    expect(press({ layout: "single", x: 0.31 * W })).toBe(1);
  });
});

describe("a touch swiped up or down", () => {
  it("decides on its first move past 4 px: sideways drags a corner, up or down swipes", () => {
    expect(touchIntent(3, 2, DEFAULTS)).toBe("wait");
    expect(touchIntent(-6, 2, DEFAULTS)).toBe("drag");
    expect(touchIntent(2, -6, DEFAULTS)).toBe("swipe");
    expect(swipeDirection(-1)).toBe(1);
    expect(swipeDirection(1)).toBe(-1);
  });

  it("turns with the finger: complete after 60 % of the page's height, never past", () => {
    expect(swipeAmount(-0.3 * H, 1, size, DEFAULTS)).toBeCloseTo(0.5);
    expect(swipeAmount(-H, 1, size, DEFAULTS)).toBe(1);
    expect(swipeAmount(0.3 * H, 1, size, DEFAULTS)).toBe(0); // backward: no forward turn
    expect(swipeAmount(0.3 * H, -1, size, DEFAULTS)).toBeCloseTo(0.5);
  });

  it("moves the corner along the lifted arc, from rest to turned, clamped", () => {
    const from = cornerRest("bottom", size);
    const to = cornerTurned("bottom", size);
    const path = { corner: "bottom" as const, size, lift: 0.2 * H };
    expect(swipeCorner(0, from, to, path)).toEqual(from);
    expect(swipeCorner(1, from, to, path).x).toBeCloseTo(to.x);
    expect(swipeCorner(1, from, to, path).y).toBeCloseTo(to.y);
    // Mid-way it's lifted into the page (up, for the bottom corner).
    expect(swipeCorner(0.5, from, to, path).y).toBeLessThan(H - 0.1 * H);
  });

  it("turns once past half its way or on a flick; else falls back", () => {
    expect(swipeRelease({ amount: 0.5, velocity: 0 }, DEFAULTS)).toBe("turn");
    expect(swipeRelease({ amount: 0.2, velocity: 0.5 }, DEFAULTS)).toBe("turn");
    expect(swipeRelease({ amount: 0.49, velocity: 0.1 }, DEFAULTS)).toBe("fall-back");
  });
});

describe("framePageX", () => {
  it("measures a press across the page in the frame, the book slid or not", () => {
    // On the inside front board the book is slid a page right: a press at -100 from the book's
    // edge is 300 px into the visible page (400 wide), on its right half.
    expect(framePageX(-100, 1, 400)).toBe(300);
    expect(framePageX(120, 0, 400)).toBe(120);
  });
});
