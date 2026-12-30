import { clampCorner } from "./geometry";
import type { Corner, Point, Size } from "./types";

/** Easing, the lifted arc of a turn, and a frame loop that tests can drive. */

/** Slow, fast, slow (cubic): a board swinging on its hinge. */
export function easeInOut(x: number): number {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/** Gently in and out (sine): a page turned by a click or a key, softer than a board. */
export function easeInOutSine(x: number): number {
  return (1 - Math.cos(Math.PI * x)) / 2;
}

/** Fast, then slowing as it lands (cubic): a release, a fall back, a peek. */
export function easeOut(x: number): number {
  return 1 - Math.pow(1 - x, 3);
}

/**
 * The pulled corner `k` of the way (0…1) from `from` to `to`. With a `lift`, it rises on an
 * arc that far into the page (a clicked turn; 0 is a flat one), eased in and out (sine); without,
 * it eases out. The result is always clamped, so the paper stays on the spine.
 */
export function cornerAt(
  k: number,
  from: Point,
  to: Point,
  path: { readonly corner: Corner; readonly size: Size; readonly lift?: number },
): Point {
  const { lift } = path;
  const e = lift === undefined ? easeOut(k) : easeInOutSine(k);
  const p = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e };
  if (lift) p.y += (path.corner === "top" ? 1 : -1) * lift * Math.sin(Math.PI * Math.pow(k, 0.85));
  return clampCorner(p, path.corner, path.size);
}

/** Where time comes from: the browser's, or a test's. */
export interface Clock {
  now(): number;
  frame(callback: () => void): number;
  cancelFrame(id: number): void;
}

/** The browser's clock. Its globals are only touched when used, never on import. */
export const browserClock: Clock = {
  now: () => performance.now(),
  frame: (callback) => requestAnimationFrame(() => callback()),
  cancelFrame: (id) => cancelAnimationFrame(id),
};

/** A running tween: `done` resolves `true` once finished, `false` if cancelled. */
export interface Tween {
  readonly done: Promise<boolean>;
  cancel(): void;
}

/**
 * Calls `onFrame(k)` once per frame, k going from 0 to 1 over `ms` (never outside 0…1);
 * `ms ≤ 0` jumps straight to 1. If `onFrame` throws, the tween stops and `done` resolves
 * `false`.
 */
export function tween(
  ms: number,
  onFrame: (k: number) => void,
  clock: Clock = browserClock,
): Tween {
  let id = 0;
  let settle: (finished: boolean) => void = () => {};
  let over = false;
  const done = new Promise<boolean>((resolve) => (settle = resolve));
  const finish = (finished: boolean) => {
    if (over) return;
    over = true;
    settle(finished);
  };
  if (ms <= 0) {
    try {
      onFrame(1);
    } catch (error) {
      finish(false);
      throw error;
    }
    finish(true);
    return { done, cancel: () => {} };
  }
  const start = clock.now();
  const step = () => {
    if (over) return;
    const k = Math.min(1, Math.max(0, (clock.now() - start) / ms));
    try {
      onFrame(k);
    } catch (error) {
      finish(false); // whoever awaits `done` isn't left waiting
      throw error;
    }
    if (over) return; // cancelled from inside onFrame
    if (k < 1) id = clock.frame(step);
    else finish(true);
  };
  id = clock.frame(step);
  return {
    done,
    cancel: () => {
      if (over) return;
      clock.cancelFrame(id);
      finish(false);
    },
  };
}
