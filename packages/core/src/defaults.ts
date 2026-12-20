/** How the book moves and answers the hand: durations in milliseconds, sizes and shares as noted. */
export interface Settings {
  /** A page turned by a click or a key. */
  readonly turnMs: number;
  /** How high a clicked turn lifts the corner, as a share of the page's height. */
  readonly turnLift: number;
  /** On one page at a time, the previous page coming back. */
  readonly reverseTurnMs: number;
  /** A released page that turns: at least this long… */
  readonly releaseMinMs: number;
  /** …plus up to this much, the farther it still has to go. */
  readonly releaseSpanMs: number;
  /** A released page falling back. */
  readonly fallBackMs: number;
  /** A board swinging on its hinge. */
  readonly boardMs: number;
  /** A board swinging, or the book sliding across, on one page at a time. */
  readonly boardSingleMs: number;
  /** A fade (far jumps, reduced motion). */
  readonly fadeMs: number;
  /** A corner lifting under the pointer. */
  readonly peekInMs: number;
  /** A peeked corner lying back down. */
  readonly peekOutMs: number;
  /** A released page turns once its corner passed this share of the width from the spine. */
  readonly turnThreshold: number;
  /** …or when flicked toward the spine faster than this, in pixels per millisecond. */
  readonly flick: number;
  /** How closely the paper follows the hand on each move (1 = exactly, lower = heavier). */
  readonly weight: number;
  /** A press nearer the spine than this share of the width is a tap, not a grab. */
  readonly grabZone: number;
  /** How far a grabbed corner lifts at once, in pixels. */
  readonly grabNudge: number;
  /** A pointer that moved less than this, in pixels, didn't drag: its release turns the page. */
  readonly moveThreshold: number;
  /** A corner peeks when the pointer is within this share of the width from it. */
  readonly peekZone: number;
  /** …and up to this many pixels past the page's edge. */
  readonly peekSlop: number;
  /** A peeked corner moves in by this share of the width… */
  readonly peekIn: number;
  /** …and away from its edge by this share of the width. */
  readonly peekDown: number;
  /** A swipe longer than this, in pixels, turns the page (closed, or with reduced motion). */
  readonly swipe: number;
  /**
   * A touch swiped up or down turns the page with the finger: the turn is complete after this
   * share of the page's height.
   */
  readonly swipeSpan: number;
  /** A press shorter than this is a tap. */
  readonly tapMs: number;
  /** On one page at a time, a tap within this share of the width from the left goes back. */
  readonly singleTapZone: number;
  /** The page block's edge at its thickest: at least this many pixels… */
  readonly edgeMin: number;
  /** …or this share of the page's width, if more… */
  readonly edgeRatio: number;
  /** …on top of this base, in pixels. */
  readonly edgeBase: number;
}

/** The default feel. A book can override any of these (`withDefaults`). */
export const DEFAULTS: Readonly<Settings> = Object.freeze({
  turnMs: 800,
  turnLift: 0.2,
  reverseTurnMs: 800,
  releaseMinMs: 320,
  releaseSpanMs: 300,
  fallBackMs: 360,
  boardMs: 1150,
  boardSingleMs: 800,
  fadeMs: 230,
  peekInMs: 260,
  peekOutMs: 220,
  turnThreshold: 0.2,
  flick: 0.45,
  weight: 0.55,
  grabZone: 0.35,
  grabNudge: 8,
  moveThreshold: 4,
  peekZone: 0.16,
  peekSlop: 4,
  peekIn: 0.1,
  peekDown: 0.08,
  swipe: 40,
  swipeSpan: 0.6,
  tapMs: 500,
  singleTapZone: 0.3,
  edgeMin: 3,
  edgeRatio: 0.022,
  edgeBase: 1.5,
});

/** The settings that are shares of the page (0…1), not durations or pixels. */
const SHARES: ReadonlySet<string> = new Set([
  "turnLift",
  "turnThreshold",
  "weight",
  "grabZone",
  "peekZone",
  "peekIn",
  "peekDown",
  "singleTapZone",
  "swipeSpan",
  "edgeRatio",
]);

/**
 * The defaults with some values changed, e.g. `withDefaults({ turnMs: 700 })`.
 * An `undefined` value keeps the default (handy for optional props). Throws on a name that
 * isn't a setting, on a value that isn't a finite number ≥ 0, on a share above 1, and on a
 * weight or a swipe span of 0.
 */
export function withDefaults(overrides: Partial<Settings> = {}): Readonly<Settings> {
  const merged: Record<string, number> = { ...DEFAULTS };
  for (const [key, value] of Object.entries(overrides)) {
    if (!Object.hasOwn(DEFAULTS, key)) throw new TypeError(`Unknown sketchbook setting: ${key}`);
    if (value === undefined) continue; // an unset option keeps its default
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
      throw new RangeError(`The sketchbook setting ${key} must be a number ≥ 0 (got ${value})`);
    }
    if (SHARES.has(key) && value > 1) {
      throw new RangeError(`The sketchbook setting ${key} is a share: 0 to 1 (got ${value})`);
    }
    if (key === "weight" && value === 0) {
      throw new RangeError(
        "The sketchbook setting weight must be above 0 (the paper wouldn't move)",
      );
    }
    if (key === "swipeSpan" && value === 0) {
      throw new RangeError(
        "The sketchbook setting swipeSpan must be above 0 (a swipe would never turn)",
      );
    }
    merged[key] = value;
  }
  return Object.freeze(merged as unknown as Settings);
}
