import type { Settings } from "../core/defaults";
import {
  bookPlacement,
  boardShade,
  edgeThickness,
  flapClip,
  flapMatrix,
  foldShading,
  frontClip,
  reflect,
  turnAmount,
  type Fold,
  type ShadeLine,
  type SwingGround,
} from "../core/geometry";
import type { Direction, Layout, Point, Size } from "../core/types";

/**
 * The core's geometry as CSS: strings for clip-paths, transforms and shading gradients.
 * Pure, so the drawing is tested without a browser; the component writes these to elements.
 */

const n = (x: number, digits = 2) => x.toFixed(digits);
/** The book's shadow ink and highlight (`--sb-shade`, `--sb-light`): one warm light. */
const dark = (a: number) => `rgb(var(--sb-shade) / ${n(a, 3)})`;
const light = (a: number) => `rgb(var(--sb-light) / ${n(a, 3)})`;

/** A CSS `polygon()` for a clip-path. */
export function polygon(points: readonly Point[]): string {
  return `polygon(${points.map((p) => `${n(p.x)}px ${n(p.y)}px`).join(",")})`;
}

/** A shading strip: a band from the fold, rotated to run away from it. */
export interface StripStyle {
  readonly left: string;
  readonly top: string;
  readonly width: string;
  readonly transform: string;
  readonly background: string;
}

const strip = (line: ShadeLine, background: string): StripStyle => ({
  left: `${n(line.x)}px`,
  top: `${n(line.y)}px`,
  width: `${n(Math.max(1, line.width))}px`,
  transform: `translateY(-50%) rotate(${n(line.angle, 4)}rad)`,
  background,
});

/** Everything a fold frame writes: the two clips, the flap's place and shadow, the shading. */
export interface TurnStyle {
  readonly frontClip: string;
  /** Null while the page lies flat: no flap to draw. */
  readonly flap: {
    readonly clip: string;
    readonly transform: string;
    readonly shadow: string;
    readonly shade: StripStyle;
    readonly edge: StripStyle;
    /**
     * How far the paper you see reaches below the page's bottom edge, in pixels: 0 or less
     * (above it) for a peek and a turn by the bottom corner from its place (a click, a key, a
     * swipe); more while a corner is pulled past the edge, or a tap on a top corner swings it
     * down.
     */
    readonly below: number;
  } | null;
  readonly castWide: StripStyle | null;
  readonly castNear: StripStyle | null;
  readonly frontShade: StripStyle | null;
}

/**
 * A fold frame's styles: the front clipped, the flap laid over by its matrix with its shadow
 * (wider and softer as it lifts), and the shading of a rolled sheet of paper.
 */
export function turnStyle(f: Fold, dir: Direction, size: Size, spineX: number): TurnStyle {
  const frontClipCss = polygon(frontClip(f, dir, size));
  if (f.flap.length < 3) {
    return {
      frontClip: frontClipCss,
      flap: null,
      castWide: null,
      castNear: null,
      frontShade: null,
    };
  }
  const { lift } = turnAmount(f, size);
  const s = foldShading(f, dir, size, spineX);
  const m = flapMatrix(f, dir, size, spineX);
  // The flap's shadow falls toward the spine, across the fold, plus down-right from the light.
  const k = 0.016 * size.width * lift;
  const ox = -dir * f.normal.x * k + 2 * lift;
  const oy = -f.normal.y * k + 4 * lift;
  const near = 0.16 + 0.12 * lift;
  const wide = 0.05 + 0.17 * lift;
  return {
    frontClip: frontClipCss,
    flap: {
      clip: polygon(flapClip(f, dir, size)),
      transform: `matrix(${m.map((v) => n(v, 5)).join(",")})`,
      shadow: `drop-shadow(${n(ox, 1)}px ${n(oy, 1)}px ${n(4 + 10 * lift, 1)}px ${dark(0.14 + 0.16 * lift)})`,
      shade: strip(
        s.flap,
        `linear-gradient(90deg, ${dark(0.12 * lift)} 0, ${light(0.2 * lift)} 5%, ${light(0.05 * lift)} 22%, ${dark(0.03 * lift)} 55%, ${dark(0.05 * lift)} 100%)`,
      ),
      edge: strip(s.flapEdge, `linear-gradient(90deg, ${dark(0.18 * lift)}, transparent)`),
      below: Math.max(...f.flap.map((p) => reflect(f, p).y)) - size.height,
    },
    castWide: strip(
      s.castWide,
      `linear-gradient(90deg, ${dark(wide)} 0, ${dark(wide * 0.55)} 18%, ${dark(wide * 0.22)} 45%, ${dark(wide * 0.06)} 75%, transparent)`,
    ),
    castNear: strip(
      s.castNear,
      `linear-gradient(90deg, ${dark(near)} 0, ${dark(near * 0.45)} 35%, transparent)`,
    ),
    frontShade: strip(
      s.front,
      `linear-gradient(90deg, ${light(0.18 * lift)} 0, ${dark(0.2 * lift + 0.05)} 6%, ${dark(0.06 * lift)} 45%, transparent)`,
    ),
  };
}

/**
 * The turned page's opacity on one page at a time: past the spine there's no left page to land
 * on, so it fades out over the last quarter of the turn (and back in, going back) instead of
 * vanishing as the turn lands. 1 for the rest of the turn.
 */
export function singleFlapOpacity(f: Fold, size: Size): number {
  const { turned } = turnAmount(f, size);
  return Math.min(1, Math.max(0, (1 - turned) / 0.25));
}

/**
 * One page at a time, the inside of the front board's opacity as the book slides (`e` the
 * slide's eased progress): leaving for page 1 it fades as it nears the frame's edge, gone just
 * before rest; coming back it's whole before it settles. A fixed band of `e`, the same in any box.
 */
export function slideCoverOpacity(e: number, leaving: boolean): number {
  const step = (a: number, b: number) => {
    const t = Math.min(1, Math.max(0, (e - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  return leaving ? 1 - step(0.3, 0.85) : step(0.15, 0.7);
}

/** The focus ring's left and right insets around a ground's box (4 px outside it). */
export function ringInsets(g: SwingGround): readonly [string, string] {
  return [`${n(g.groundLeft + g.squareLeft - 4)}px`, `${n(g.groundRight + g.squareRight - 4)}px`];
}

/** A board's frame: its turn on the hinge, how dark it is, its shadow on either side. */
export interface BoardStyle {
  readonly transform: string;
  readonly tint: string;
  readonly castLeft: string;
  readonly castRight: string;
}

/** A swinging board at `degrees` (see the core's `boardAngle`). */
export function boardStyle(degrees: number): BoardStyle {
  const { tint, cast, castSide } = boardShade(degrees);
  return {
    transform: `rotateY(${n(degrees, 3)}deg)`,
    tint: n(tint, 3),
    castLeft: castSide === "left" ? n(cast, 3) : "0",
    castRight: castSide === "right" ? n(cast, 3) : "0",
  };
}

/** Where the book sits: its offset, and the ground shadow under each side. */
export interface PlaceStyle {
  readonly transform: string;
  readonly groundLeft: string;
  readonly groundRight: string;
}

/** The book shifted by `shiftPages` page widths (a closed book centres its board). */
export function placeStyle(shiftPages: number, pageWidth: number, layout: Layout): PlaceStyle {
  const p = bookPlacement(shiftPages, pageWidth, layout);
  return {
    transform: `translateX(${n(p.x)}px)`,
    groundLeft: `${n(p.groundLeft)}px`,
    groundRight: `${n(p.groundRight)}px`,
  };
}

/** A page-block edge: its thickness, and whether it shows. */
export interface EdgeStyle {
  readonly thick: string;
  readonly opacity: string;
  /** The spacing of its lines: one per leaf of paper, at least 2 px apart. */
  readonly leaf: string;
}

/**
 * The page block's edge for a share (0…1) of the pages on that side, holding `leaves` leaves:
 * one line each while they fit 2 px apart, then as many as fit, evenly spaced.
 */
export function edgeStyle(
  share: number,
  pageWidth: number,
  settings: Pick<Settings, "edgeMin" | "edgeRatio" | "edgeBase">,
  leaves: number = Infinity,
): EdgeStyle {
  const thick = Math.round(edgeThickness(share, pageWidth, settings) * 10) / 10;
  // As many lines as leaves, or as fit 2 px apart, spread evenly over the edge; rounded up,
  // so the last one never spills a sliver at the far side.
  const lines = Math.min(leaves, Math.floor(thick / 2));
  const leaf = lines > 0 ? Math.ceil((thick / lines) * 100) / 100 : 2;
  return {
    thick: `${n(thick, 1)}px`,
    opacity: share > 0 ? "1" : "0",
    leaf: `${n(leaf, 2)}px`,
  };
}
