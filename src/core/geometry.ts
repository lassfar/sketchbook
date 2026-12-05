import type { Settings } from "./defaults";
import type { Board, Corner, Direction, Layout, Point, Size } from "./types";

/**
 * The paper fold, the boards' swing and the page block, as plain numbers.
 *
 * A page is a rectangle with its spine at x = 0. The pulled corner C (on the outer edge, at
 * the top or the bottom) follows the pointer P. The fold is the perpendicular bisector of
 * C–P: the part on C's side folds over, reflected across that line, and shows the page's
 * back. Everything here is drawn with two clip-path polygons and one matrix.
 */

/** The y of a corner: 0 for the top, the page's height for the bottom. */
export function cornerY(corner: Corner, size: Size): number {
  return corner === "top" ? 0 : size.height;
}

/** `p` pulled back inside the circle of radius `r` around `c`. */
const within = (p: Point, c: Point, r: number): Point => {
  const dx = p.x - c.x;
  const dy = p.y - c.y;
  const d = Math.hypot(dx, dy);
  return d > r ? { x: c.x + (dx * r) / d, y: c.y + (dy * r) / d } : p;
};

/** Where a corner rests: on the page's outer edge. A key or click turn starts here. */
export function cornerRest(corner: Corner, size: Size): Point {
  return { x: size.width, y: cornerY(corner, size) };
}

/**
 * Where a turned corner lands: a page's width past the spine, on the other side. A turn ends
 * here; the previous page coming back on one page at a time starts here.
 */
export function cornerTurned(corner: Corner, size: Size): Point {
  return clampCorner({ x: -size.width, y: cornerY(corner, size) }, corner, size);
}

/**
 * Where the pulled corner may go, so the paper stays attached to the spine: within a page's
 * width of the spine's end on the corner's edge, and within the page's diagonal of the other
 * end. Three passes settle the two limits together.
 */
export function clampCorner(pointer: Point, corner: Corner, size: Size): Point {
  const cy = cornerY(corner, size);
  const near: Point = { x: 0, y: cy };
  const far: Point = { x: 0, y: size.height - cy };
  const diagonal = Math.hypot(size.width, size.height);
  let p = pointer;
  for (let i = 0; i < 3; i++) {
    p = within(p, near, size.width);
    p = within(p, far, diagonal);
  }
  return p;
}

/** A page folded along a line: its two parts, and the line itself. */
export interface Fold {
  /** The middle of corner–pointer: a point on the fold line. */
  readonly mid: Point;
  /** The unit normal of the fold line, pointing toward the corner's side. */
  readonly normal: Point;
  /** How far the corner travelled (corner to pointer), in pixels. */
  readonly distance: number;
  /** The part that stays flat, as a polygon (page coordinates). */
  readonly front: readonly Point[];
  /** The part that folds over, before it's reflected (page coordinates). */
  readonly flap: readonly Point[];
}

/** Below this travel the page lies flat: no flap. */
const AT_REST = 0.5;

/** The signed distance of `p` from the fold line (positive on the corner's side). */
const side = (f: Fold, p: Point): number =>
  (p.x - f.mid.x) * f.normal.x + (p.y - f.mid.y) * f.normal.y;

/** The part of a convex polygon on one side of the fold line (Sutherland–Hodgman, one edge). */
const clip = (f: Fold, polygon: readonly Point[], keepCornerSide: boolean): Point[] => {
  const out: Point[] = [];
  const keep = (s: number) => (keepCornerSide ? s > 0 : s <= 0);
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i]!;
    const b = polygon[(i + 1) % polygon.length]!;
    const sa = side(f, a);
    const sb = side(f, b);
    if (keep(sa)) out.push(a);
    if (keep(sa) !== keep(sb)) {
      const t = sa / (sa - sb);
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
  }
  return out;
};

/** The page folded by its corner pulled to `pointer` (clamp it first with `clampCorner`). */
export function fold(pointer: Point, corner: Corner, size: Size): Fold {
  const c: Point = { x: size.width, y: cornerY(corner, size) };
  const distance = Math.hypot(c.x - pointer.x, c.y - pointer.y);
  const unit = distance || 1;
  const line = {
    mid: { x: (c.x + pointer.x) / 2, y: (c.y + pointer.y) / 2 },
    normal: { x: (c.x - pointer.x) / unit, y: (c.y - pointer.y) / unit },
    distance,
  };
  const page: Point[] = [
    { x: 0, y: 0 },
    { x: size.width, y: 0 },
    { x: size.width, y: size.height },
    { x: 0, y: size.height },
  ];
  const draft: Fold = { ...line, front: page, flap: [] };
  if (distance < AT_REST) return draft;
  return { ...line, front: clip(draft, page, false), flap: clip(draft, page, true) };
}

/** `p` mirrored across the fold line: where a point of the flap lands once folded over. */
export function reflect(f: Fold, p: Point): Point {
  const k = 2 * side(f, p);
  return { x: p.x - k * f.normal.x, y: p.y - k * f.normal.y };
}

/**
 * A polygon in the coordinates of the face that lifts (`dir` = the side it lifts from):
 * page coordinates on a right page, mirrored on a left one. For the front's clip-path.
 */
export function frontClip(f: Fold, dir: Direction, size: Size): Point[] {
  return f.front.map((q) => ({ x: dir > 0 ? q.x : size.width - q.x, y: q.y }));
}

/**
 * The flap's polygon in the coordinates of the face on its back, which is drawn mirrored
 * (it's the other side of the paper). For the flap's clip-path.
 */
export function flapClip(f: Fold, dir: Direction, size: Size): Point[] {
  return f.flap.map((q) => ({ x: dir > 0 ? size.width - q.x : q.x, y: q.y }));
}

/**
 * The CSS `matrix(a, b, c, d, e, f)` that lays the flap's face over the page once folded:
 * from the face's own coordinates to the book's (`spineX` = the spine's x in the book).
 */
export function flapMatrix(
  f: Fold,
  dir: Direction,
  size: Size,
  spineX: number,
): [number, number, number, number, number, number] {
  const map = (u: Point): Point => {
    const onPage = reflect(f, { x: dir > 0 ? size.width - u.x : u.x, y: u.y });
    return { x: spineX + dir * onPage.x, y: onPage.y };
  };
  const o = map({ x: 0, y: 0 });
  const ex = map({ x: 1, y: 0 });
  const ey = map({ x: 0, y: 1 });
  return [ex.x - o.x, ex.y - o.y, ey.x - o.x, ey.y - o.y, o.x, o.y];
}

/** How far a page is turned and how lifted it is, for its shading. */
export interface TurnAmount {
  /** 0 at rest, 1 once the fold reaches the spine. */
  readonly turned: number;
  /** 0 flat, 1 standing up mid-turn: the shadows and highlights scale with it. */
  readonly lift: number;
  /** How far the shading reaches from the fold, in pixels. */
  readonly reach: number;
}

/** The turn's progress, for shading: the lift peaks mid-turn, a touch before half-way. */
export function turnAmount(f: Fold, size: Size): TurnAmount {
  const turned = Math.min(1, f.distance / (2 * size.width));
  return {
    turned,
    lift: Math.sin(Math.PI * Math.min(1, turned * 1.05)),
    reach: Math.min(size.width * 0.45, f.distance * 0.5),
  };
}

/**
 * A board's angle on its hinge, in degrees, `e` of the way through its swing (0…1, eased).
 * The front: 0° closed, −180° open. The back: 0° open (under the right pages), −180° closed.
 */
export function boardAngle(board: Board, open: boolean, e: number): number {
  const from = board === "front" ? (open ? 0 : -180) : open ? -180 : 0;
  const to = board === "front" ? (open ? -180 : 0) : open ? 0 : -180;
  return from + (to - from) * e;
}

/** A swinging board's shading. */
export interface BoardShade {
  /** How dark the board turns away from the light (0…0.2): darkest edge-on. */
  readonly tint: number;
  /** Its shadow on the pages it hangs over (0…0.55): strongest as it rises from them. */
  readonly cast: number;
  /** The side the shadow falls on: the right before it stands up (90°), then the left. */
  readonly castSide: "left" | "right";
}

/** The shading of a board at `degrees` on its hinge (see `boardAngle`). */
export function boardShade(degrees: number): BoardShade {
  const a = Math.abs(degrees);
  const rad = (a * Math.PI) / 180;
  return {
    tint: 0.2 * Math.abs(Math.sin(rad)),
    cast: 0.55 * Math.abs(Math.sin(2 * rad)),
    castSide: a < 90 ? "right" : "left",
  };
}

/**
 * A page-block edge's thickness in pixels, for a share (0…1) of the pages on that side:
 * none when there are none, else a base plus up to the thickest edge.
 */
export function edgeThickness(
  share: number,
  pageWidth: number,
  settings: Pick<Settings, "edgeMin" | "edgeRatio" | "edgeBase">,
): number {
  if (share <= 0) return 0;
  return settings.edgeBase + Math.max(settings.edgeMin, pageWidth * settings.edgeRatio) * share;
}

/** Where the book sits, and the ground shadow under each side. */
export interface BookPlacement {
  /** The book's horizontal offset, in pixels. */
  readonly x: number;
  /** The width of the ground shadow on the left and on the right, in pixels. */
  readonly groundLeft: number;
  readonly groundRight: number;
}

/**
 * Where the book sits for a shift in page widths (see `bookShift` in the book model): a closed
 * book sits centred on its one board, its ground shadow following it.
 */
export function bookPlacement(
  shiftPages: number,
  pageWidth: number,
  layout: Layout,
): BookPlacement {
  const x = shiftPages * pageWidth;
  if (pageWidth <= 0) return { x, groundLeft: 0, groundRight: 0 };
  // One page: shifted, the book's board lies left of the spine; the ground goes with it.
  if (layout === "single") return { x, groundLeft: x ? -x : 0, groundRight: x };
  const half = pageWidth / 2;
  return {
    x,
    groundLeft: Math.max(0, (-x / half) * pageWidth),
    groundRight: Math.max(0, (x / half) * pageWidth),
  };
}

/** The ground shadow's box while a board swings (see `boardGround`). */
export interface SwingGround {
  /** The ground's insets from the book's own frame, as at rest (`bookPlacement`). */
  readonly groundLeft: number;
  readonly groundRight: number;
  /** Its shadow box's insets from the ground, as the CSS sets them at rest: the boards' square. */
  readonly squareLeft: number;
  readonly squareRight: number;
}

/**
 * The ground shadow's box while a board swings: the exact footprint on the table. Two pages:
 * the page block keeps its half and the boards' `square` past its outer edge; the board's side
 * is covered only as far as the board reaches, `(pageWidth + square) × cos θ` once past
 * upright. One page (`layout`): the frame is the right page, the spine at its left edge; page 1
 * stays under the front board, and the back board lies under the pages whenever it's open (its
 * square past them, as on two pages); nothing under the back board but the table; the 4 px hinge
 * strip edges the spine. Written as the CSS writes it at rest (the ground's insets, then its box
 * set out by the square), so a swing ends on the resting values exactly and nothing jumps.
 */
export function boardGround(
  board: Board,
  degrees: number,
  pageWidth: number,
  square: number = 0,
  layout: Layout = "spread",
): SwingGround {
  const cos = Math.cos((degrees * Math.PI) / 180);
  if (layout === "single") {
    // Every board lies right of the spine at 0° and left of it at −180°.
    const right = Math.max(0, cos);
    const left = Math.max(0, -cos);
    // Page 1 stays right of the front board; the last page lies left of the back board.
    return board === "front"
      ? {
          groundLeft: -pageWidth * left,
          groundRight: 0,
          squareLeft: -(4 + (square - 4) * left),
          squareRight: -square, // the back board, open under page 1
        }
      : {
          groundLeft: -pageWidth,
          groundRight: pageWidth * (1 - right),
          squareLeft: -square * left,
          squareRight: -square * right,
        };
  }
  // How far it lies over its own side: the front's is the left (open at −180°), the back's
  // the right (open at 0°).
  const reach = Math.max(0, board === "front" ? -cos : cos);
  const ground = pageWidth * (1 - reach);
  return board === "front"
    ? { groundLeft: ground, groundRight: 0, squareLeft: -square * reach, squareRight: -square }
    : { groundLeft: 0, groundRight: ground, squareLeft: -square, squareRight: -square * reach };
}

/**
 * One page at a time, the ground at rest, written as `boardGround` writes a swing (so a move
 * lands on it exactly): what lies left of the spine (`left`: the inside of the front board or
 * the closed back board, with their square, or the last page) and right of it (`right`: the
 * closed front board or the inside of the back board, or a page, which lies on the open back
 * board: its square shows past it). The 4 px hinge strip edges a bare spine.
 */
export function singleGround(
  left: "board" | "page" | null,
  right: "board" | "page" | null,
  pageWidth: number,
  square: number,
): SwingGround {
  return {
    groundLeft: left ? -pageWidth : 0,
    groundRight: right ? 0 : pageWidth,
    squareLeft: left === "board" ? -square : left ? 0 : -4,
    squareRight: right ? -square : 0,
  };
}

/** Two grounds mixed, `e` of the way from `a` to `b` (a slide's frames). */
export function mixGround(a: SwingGround, b: SwingGround, e: number): SwingGround {
  const mix = (x: number, y: number) => x + (y - x) * e;
  return {
    groundLeft: mix(a.groundLeft, b.groundLeft),
    groundRight: mix(a.groundRight, b.groundRight),
    squareLeft: mix(a.squareLeft, b.squareLeft),
    squareRight: mix(a.squareRight, b.squareRight),
  };
}

/** A line of shading across the fold: where it starts, which way it runs, how far. */
export interface ShadeLine {
  /** Its start, on the fold line, in the coordinates of the element it's drawn in. */
  readonly x: number;
  readonly y: number;
  /** Which way it runs, away from the fold, in radians (for a CSS `rotate`). */
  readonly angle: number;
  /** How far it reaches, in pixels. */
  readonly width: number;
}

/** The shading a fold needs: on the page beneath, on the front, and on the flap. */
export interface FoldShading {
  /** The lifted paper's soft, wide shadow on the page beneath, from the fold. */
  readonly castWide: ShadeLine;
  /** The tight dark line on the page beneath, right at the fold. */
  readonly castNear: ShadeLine;
  /** The front curling up toward the fold. */
  readonly front: ShadeLine;
  /** The flap's rolled surface: shade at the fold, a bright crest, falling off. */
  readonly flap: ShadeLine;
  /** The flap's thin dark edge at the fold. */
  readonly flapEdge: ShadeLine;
}

/**
 * Where to draw the shading of a fold (the colours are the renderer's). Each line is given in
 * its element's coordinates: the cast shadows in a box over the turning page's half of the
 * book (its left edge at `spineX` for a right page, at 0 for a left one), the front's and the
 * flap's in their own faces, mirrored as `frontClip` and `flapClip` are.
 */
export function foldShading(f: Fold, dir: Direction, size: Size, spineX: number): FoldShading {
  const { reach } = turnAmount(f, size);
  const angle = (n: Point) => Math.atan2(n.y, n.x);
  const castAt = { x: spineX + dir * f.mid.x - (dir > 0 ? spineX : 0), y: f.mid.y };
  const castDir = angle({ x: dir * f.normal.x, y: f.normal.y });
  const frontAt = { x: dir > 0 ? f.mid.x : size.width - f.mid.x, y: f.mid.y };
  const frontDir = angle({ x: dir > 0 ? -f.normal.x : f.normal.x, y: -f.normal.y });
  const flapAt = { x: dir > 0 ? size.width - f.mid.x : f.mid.x, y: f.mid.y };
  const flapDir = angle({ x: dir > 0 ? -f.normal.x : f.normal.x, y: f.normal.y });
  return {
    castWide: { ...castAt, angle: castDir, width: reach * 1.4 },
    castNear: { ...castAt, angle: castDir, width: Math.max(8, reach * 0.18) },
    front: { ...frontAt, angle: frontDir, width: reach * 0.9 },
    flap: { ...flapAt, angle: flapDir, width: Math.max(24, f.distance * 0.9) },
    flapEdge: { ...flapAt, angle: flapDir, width: 3 },
  };
}
