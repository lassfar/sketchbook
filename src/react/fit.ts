import type { Settings } from "../core/defaults";
import { edgeThickness } from "../core/geometry";
import type { Layout, Size } from "../core/types";

/** The settings that size the page block, and so the boards around it. */
export type EdgeSettings = Pick<Settings, "edgeMin" | "edgeRatio" | "edgeBase">;

/** How the book fills the box it's given. */
export interface FitOptions {
  /** Two pages, one, or `"auto"`: one when the box is narrower than `singleBelow`. */
  readonly layout: Layout | "auto";
  readonly singleBelow: number;
  /** `"width"`: fit the box's width (its height follows). `"contain"`: fit its height too. */
  readonly fit: "width" | "contain";
  /** A page's width over its height. */
  readonly pageRatio: number;
  readonly maxPageWidth: number;
  /** The book's tallest outer height, in pixels (`Infinity`: no cap). */
  readonly maxHeight: number;
  readonly edges: EdgeSettings;
}

/** The layout and the page size for a box. */
export interface Fitted {
  readonly layout: Layout;
  readonly page: Size;
}

/** How far the boards stand past the pages: beyond the page block's edges, and above and below. */
export interface Square {
  readonly x: number;
  readonly y: number;
}

/** The boards stand this far past the thickest page block, at the fore-edge. */
const SQUARE_PAST_EDGE = 5;
/** Room kept around the boards for the focus ring: its 4 px offset and 2 px line. */
const RING = 6;
/** Room above and below for a lifted page, as a share of the page's height (the CSS keeps it). */
export const LIFT_ROOM = 0.03;

/**
 * The boards' square: past the whole page block's thickness (the same all through the book,
 * like real boards), and 0.8 % of the page's height above and below, at least 4 px.
 */
export function boardSquare(page: Size, edges: EdgeSettings): Square {
  if (page.width <= 0) return { x: 0, y: 0 };
  return {
    x: edgeThickness(1, page.width, edges) + SQUARE_PAST_EDGE,
    y: Math.max(4, page.height * 0.008),
  };
}

/**
 * The book's layout and page size in a box of `box` pixels, keeping room for the boards' square
 * and the focus ring on every side. Whole pixels, never below 0: an unmeasured or hidden box
 * (0 × 0) gives a page of 0, which the component doesn't draw.
 */
export function fitBook(box: Size, options: FitOptions): Fitted {
  const layout: Layout =
    options.layout === "auto"
      ? box.width < options.singleBelow
        ? "single"
        : "spread"
      : options.layout;
  const pages = layout === "single" ? 1 : 2;
  const { edgeBase, edgeMin, edgeRatio } = options.edges;
  // Each side needs the square (base + max(min, width × ratio) + 5) and the ring: the room
  // grows with the page, so the widest page meets both linear cases.
  const fixed = 2 * (edgeBase + SQUARE_PAST_EDGE + RING);
  let width = Math.min(
    options.maxPageWidth,
    (box.width - fixed - 2 * edgeMin) / pages,
    (box.width - fixed) / (pages + 2 * edgeRatio),
  );
  const tallest = Math.min(options.fit === "contain" ? box.height : Infinity, options.maxHeight);
  if (tallest < Infinity) {
    // Above and below: the square (at least 4 px, or 0.8 % of the page), the ring, and room
    // for a lifted page, so a turn stays in view.
    const lift = 1 + 2 * LIFT_ROOM;
    const height = Math.min(
      (tallest - 2 * (4 + RING)) / lift,
      (tallest - 2 * RING) / (lift + 0.016),
    );
    width = Math.min(width, height * options.pageRatio);
  }
  width = Math.max(0, Math.floor(width));
  const height = options.pageRatio > 0 ? Math.floor(width / options.pageRatio) : 0;
  return { layout, page: { width, height: width > 0 ? height : 0 } };
}

/** A measure of the book's box, and when it came (ms). */
export interface Measure extends Size {
  readonly at: number;
}

/** A measure brought back this soon after the one before last is a flip, not a resize. */
const FLIP_MS = 250;
/**
 * …and by no more than a scrollbar's width, in pixels at a zoom of 100 %: 17 at most, times 3 for a
 * dense screen, whose pixel ratio is higher than the zoom.
 */
const FLIP_PX = 52;

/**
 * The box to fit for a new measure, after the `last` one and the one `before` it. A book whose
 * height brings up a scrollbar in its container (one that takes room, as with a mouse) narrows the
 * box: it refits shorter, the scrollbar goes, the box widens, it refits taller, and so on, every
 * frame. When a measure brings back the one before last that quickly, the narrower of the two is
 * kept: it fits with the scrollbar showing, so nothing moves and the loop ends. A slow return (a
 * sidebar opened and closed), or one wider than a scrollbar, is a real resize. A scrollbar keeps
 * its size on the screen, so zoomed out (`pixelRatio` below 1) it takes more of the page's pixels.
 */
export function steadyBox(
  before: Measure | undefined,
  last: Measure | undefined,
  box: Measure,
  pixelRatio: number,
): Size {
  if (
    !last ||
    before?.width !== box.width ||
    before.height !== box.height ||
    box.at - before.at > FLIP_MS
  ) {
    return box;
  }
  const wider = box.width - last.width;
  return wider > 0 && wider * Math.min(1, pixelRatio) <= FLIP_PX ? last : box;
}
