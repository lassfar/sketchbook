import type { Settings } from "./defaults";
import { clampCorner, cornerY } from "./geometry";
import type { Board, Corner, Direction, Layout, Point, Size } from "./types";

/**
 * Reading the hand: which corner a press grabs, how the paper follows, and what a release
 * means. Points are page coordinates (x from the spine outward), already mirrored for a left
 * page by the caller.
 */

type GestureSettings = Pick<
  Settings,
  | "grabZone"
  | "grabNudge"
  | "moveThreshold"
  | "peekZone"
  | "peekSlop"
  | "peekIn"
  | "peekDown"
  | "turnThreshold"
  | "flick"
  | "releaseMinMs"
  | "releaseSpanMs"
  | "swipe"
  | "swipeSpan"
  | "tapMs"
  | "singleTapZone"
>;

/** The corner nearer the point: top or bottom half of the page. */
export function cornerOf(point: Point, size: Size): Corner {
  return point.y < size.height / 2 ? "top" : "bottom";
}

/**
 * The corner a press grabs, or null when it's nearer the spine than the grab zone: there a
 * press is a tap, not a drag.
 */
export function grabCorner(point: Point, size: Size, settings: GestureSettings): Corner | null {
  return point.x < size.width * settings.grabZone ? null : cornerOf(point, size);
}

/** Where a grabbed corner jumps at once: lifted by the nudge, so the grab shows. */
export function grabStart(corner: Corner, size: Size, settings: GestureSettings): Point {
  const cy = cornerY(corner, size);
  const into = corner === "top" ? 1 : -1;
  return clampCorner(
    { x: size.width - settings.grabNudge, y: cy + into * settings.grabNudge },
    corner,
    size,
  );
}

/** The corner's offset from where it was grabbed: kept, so the paper doesn't jump to the hand. */
export function grabOffset(point: Point, corner: Corner, size: Size): Point {
  return { x: size.width - point.x, y: cornerY(corner, size) - point.y };
}

/** The corner under a hovering pointer, or null when it's not near enough to peek. */
export function hoverCorner(point: Point, size: Size, settings: GestureSettings): Corner | null {
  const corner = cornerOf(point, size);
  const near = size.width * settings.peekZone;
  const inside =
    point.x > size.width - near &&
    point.x <= size.width + settings.peekSlop &&
    Math.abs(point.y - cornerY(corner, size)) < near;
  return inside ? corner : null;
}

/** Where a peeking corner lifts to: a little in from the edge, a little down (or up). */
export function peekTarget(corner: Corner, size: Size, settings: GestureSettings): Point {
  const into = corner === "top" ? 1 : -1;
  return {
    x: size.width - size.width * settings.peekIn,
    y: cornerY(corner, size) + into * size.width * settings.peekDown,
  };
}

/** One move of the paper toward the hand, `weight` of the way: it follows a touch behind. */
export function follow(current: Point, target: Point, weight: number): Point {
  return {
    x: current.x + (target.x - current.x) * weight,
    y: current.y + (target.y - current.y) * weight,
  };
}

/**
 * The pointer's speed outward, from the spine (pixels per millisecond), smoothed over the
 * last moves. `dx` is outward too: on a left page, mirror the screen's delta (`dir * dx`), so
 * a flick toward the spine is negative on both pages.
 */
export function smoothVelocity(previous: number, dx: number, dt: number): number {
  return 0.7 * previous + 0.3 * (dx / Math.max(1, dt));
}

/** Whether a pointer that moved `dx` and `dy` pixels, any way, has started a drag. */
export function hasMoved(dx: number, dy: number, settings: GestureSettings): boolean {
  return Math.hypot(dx, dy) > settings.moveThreshold;
}

/** What a released page does: turns, or falls back flat. */
export type Release = "turn" | "fall-back";

/**
 * A release: a press that never dragged turns the page; a drag turns it once its corner is
 * past the threshold, or on a flick toward the spine; otherwise it falls back.
 */
export function releaseOutcome(
  drag: { readonly corner: Point; readonly velocity: number; readonly moved: boolean },
  size: Size,
  settings: GestureSettings,
): Release {
  if (!drag.moved) return "turn";
  const past = drag.corner.x < size.width * settings.turnThreshold;
  return past || drag.velocity < -settings.flick ? "turn" : "fall-back";
}

/** How long a released page takes to finish turning: longer the farther it still has to go. */
export function releaseDuration(cornerX: number, size: Size, settings: GestureSettings): number {
  const left = Math.max(0, (cornerX + size.width) / (2 * size.width));
  return settings.releaseMinMs + settings.releaseSpanMs * left;
}

/**
 * A press on a closed book, with reduced motion, or nearer the spine than the grab zone: a swipe
 * turns its way (leftward or upward = forward); a tap turns by where it landed. Returns the
 * direction, or 0 for nothing.
 */
export function simpleGesture(
  press: {
    /** How far the pointer travelled, in pixels (negative = leftward). */
    readonly dx: number;
    /** …and vertically (negative = upward). */
    readonly dy?: number;
    /** How long the press lasted. */
    readonly dt: number;
    /** The half of the book pressed: `-1` = the left page, `1` = the right. */
    readonly side: Direction;
    /** The press's x from the page's left edge (one page at a time). */
    readonly x: number;
    /** The board showing, if the book is closed. */
    readonly closed: Board | null;
    readonly layout: Layout;
  },
  size: Size,
  settings: GestureSettings,
): Direction | 0 {
  const dy = press.dy ?? 0;
  if (Math.abs(dy) > Math.abs(press.dx)) {
    if (Math.abs(dy) > settings.swipe) return dy < 0 ? 1 : -1;
  } else if (Math.abs(press.dx) > settings.swipe) return press.dx < 0 ? 1 : -1;
  if (press.dt >= settings.tapMs) return 0;
  if (press.closed === "back") return -1;
  if (press.closed === "front") return 1;
  if (press.layout === "single") return press.x < size.width * settings.singleTapZone ? -1 : 1;
  return press.side;
}

/**
 * What a touch (or a pen) means, decided on its first real move rather than at the press: it
 * waits until it has moved past the threshold, then it's a corner drag if mostly sideways, or
 * a swipe that turns the page with the finger if mostly up or down. A mouse grabs at once.
 */
export function touchIntent(
  dx: number,
  dy: number,
  settings: GestureSettings,
): "wait" | "drag" | "swipe" {
  if (!hasMoved(dx, dy, settings)) return "wait";
  return Math.abs(dy) > Math.abs(dx) ? "swipe" : "drag";
}

/** Which way a vertical swipe turns: up = forward, down = back. */
export function swipeDirection(dy: number): Direction {
  return dy < 0 ? 1 : -1;
}

/**
 * How far along its turn a swipe has taken the page (0…1): the finger's travel in the swipe's
 * direction, against `swipeSpan` of the page's height.
 */
export function swipeAmount(
  dy: number,
  dir: Direction,
  size: Size,
  settings: GestureSettings,
): number {
  return Math.min(1, Math.max(0, (-dir * dy) / (settings.swipeSpan * size.height)));
}

/**
 * The corner `amount` of the way along a swiped turn, from `from` to `to`, lifted on the same
 * arc as a clicked turn but following the finger directly (no easing), and clamped.
 */
export function swipeCorner(
  amount: number,
  from: Point,
  to: Point,
  path: { readonly corner: Corner; readonly size: Size; readonly lift: number },
): Point {
  const a = Math.min(1, Math.max(0, amount));
  const into = path.corner === "top" ? 1 : -1;
  const p = {
    x: from.x + (to.x - from.x) * a,
    y: from.y + (to.y - from.y) * a + into * path.lift * Math.sin(Math.PI * Math.pow(a, 0.85)),
  };
  return clampCorner(p, path.corner, path.size);
}

/**
 * A released swipe: it turns past half its way, or when flicked on (`velocity` in pixels per
 * millisecond along the swipe, positive = onward); otherwise it falls back.
 */
export function swipeRelease(
  swipe: { readonly amount: number; readonly velocity: number },
  settings: GestureSettings,
): Release {
  return swipe.amount >= 0.5 || swipe.velocity > settings.flick ? "turn" : "fall-back";
}

/**
 * A press's x across the page in the frame, one page at a time: the book element can be slid
 * across (`shiftPages`, e.g. to show the inside of the front board), the frame can't.
 */
export function framePageX(x: number, shiftPages: number, pageWidth: number): number {
  return x + shiftPages * pageWidth;
}
