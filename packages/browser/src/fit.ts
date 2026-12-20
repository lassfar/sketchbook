import type { Settings } from "../../core/src/defaults";
import { edgeThickness } from "../../core/src/geometry";
import type { Layout, Size } from "../../core/src/types";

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

/** The last two measures of the book's box, and when they came: to catch a size that flips. */
export interface Measures {
  readonly last: Size | null;
  readonly lastAt: number;
  readonly before: Size | null;
  readonly beforeAt: number;
}

/** A measure brought back this soon after the one before last is a flip, not a resize. */
const FLIP_MS = 250;

/**
 * The box to fit for a new measure (`at`: its time in ms). A book whose height brings up a
 * scrollbar in its container (one that takes room, as with a mouse) narrows the box: it refits
 * shorter, the scrollbar goes, the box widens, it refits taller, and so on, every frame. When a
 * measure brings back the one before last that quickly, the narrower of the two is kept: it
 * fits with the scrollbar showing, so nothing moves and the loop ends. A slow return (a sidebar
 * opened and closed) is a real resize.
 */
export function steadyBox(m: Measures, box: Size, at: number): Size {
  const { last, before } = m;
  const same = (a: Size, b: Size) => a.width === b.width && a.height === b.height;
  if (!last || !before || !same(box, before) || same(box, last) || at - m.beforeAt > FLIP_MS) {
    return box;
  }
  return last.width < box.width ? last : box;
}

/** Observe the untransformed content box and the layout viewport. */
export function observeSize(
  root: HTMLElement,
  setBox: (box: Size) => void,
  setViewportHeight: (height: number) => void,
): () => void {
  // Layout sizes, not transformed ones (a dialog scaling in), inside the padding.
  let measures: Measures = { last: null, lastAt: 0, before: null, beforeAt: 0 };
  const read = () => {
    const css = getComputedStyle(root);
    const width = root.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
    const height = root.clientHeight - parseFloat(css.paddingTop) - parseFloat(css.paddingBottom);
    // Hidden (display: none): keep the last size rather than collapse the book.
    if (width > 0) {
      const now = performance.now();
      const box = { width, height };
      const next = steadyBox(measures, box, now);
      measures = {
        last: box,
        lastAt: now,
        before: measures.last,
        beforeAt: measures.lastAt,
      };
      setBox(next);
    }
    // The layout viewport's height: steady while a phone's address bar hides on scroll.
    setViewportHeight(document.documentElement.clientHeight);
  };
  read();
  const observer = new ResizeObserver(read);
  observer.observe(root);
  window.addEventListener("resize", read);
  return () => {
    observer.disconnect();
    window.removeEventListener("resize", read);
  };
}
