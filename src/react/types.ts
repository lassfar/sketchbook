import type { CSSProperties, ReactNode, Ref } from "react";
import type { Settings } from "../core/defaults";
import type { Board, Layout } from "../core/types";

/** What the book shows now, for the project's own controls and visible line. */
export interface SketchbookState {
  /** The board showing while the book is closed, or null when it's open. */
  readonly closed: Board | null;
  /** The pages showing (0-based), in reading order. A board's inside or a blank page isn't one. */
  readonly pages: readonly number[];
  /**
   * The board whose inside is what's read when no page is: one page at a time on the inside
   * of the front or back board, or a last spread with no page. Null otherwise.
   */
  readonly inside: Board | null;
  /** How many pages the book has. */
  readonly total: number;
  /** Two pages side by side, or one at a time. */
  readonly layout: Layout;
  /** Whether `prev()` has somewhere to go (false closed on the front). */
  readonly canPrev: boolean;
  /** Whether `next()` has somewhere to go (false closed on the back). */
  readonly canNext: boolean;
}

/**
 * The book's moves, from a `ref`. Each returns a promise: `true` once the move has played,
 * `false` if there was nothing to do, or it was replaced by a later call or cancelled. A call
 * made during a move waits for it to end; only the latest waiting call is kept. Rejects if your
 * `onChange` or `labels.status` throws.
 */
export interface SketchbookHandle {
  /** One step forward: the next page, or the board swinging. */
  next(): Promise<boolean>;
  /** One step back. */
  prev(): Promise<boolean>;
  /** To the spread (or page) showing page `index` (0-based). Rejects a page it doesn't have. */
  goToPage(index: number): Promise<boolean>;
  /** Opens the book at its first open position (the first spread; on one page, the inside cover). */
  open(): Promise<boolean>;
  /** Closes the book on its front cover, from wherever it is (the back included). */
  close(): Promise<boolean>;
  /** What the book shows now. */
  readonly state: SketchbookState;
}

/** The book's words for assistive technology, for a book in another language. */
export interface SketchbookLabels {
  /** The book's name, unless `aria-label` or `aria-labelledby` is given. Default "Book". */
  readonly book?: string;
  /** What kind of thing it is, read with its name. Default "book". */
  readonly roledescription?: string;
  /**
   * The line read after each move. Default: "Front cover", "Inside front cover", "Pages 3–4 of
   * 52", "Page 7 of 52", "Inside back cover", "Back cover".
   */
  readonly status?: (state: SketchbookState) => string;
}

/** Where the book opens. */
export type SketchbookStart = number | "front" | "back";

export interface SketchbookProps {
  /** One node per page, in order. Only the pages on screen (and those turning) are mounted. */
  readonly pages: readonly ReactNode[];
  /** The front board's outside. */
  readonly cover?: ReactNode;
  /** The front board's inside: beside the first page, or one page at a time before page 1. */
  readonly insideCover?: ReactNode;
  /** The back board's inside: beside the last page, or one page at a time after the last page. */
  readonly insideBackCover?: ReactNode;
  /** The back board's outside. */
  readonly backCover?: ReactNode;
  /** Where the book opens: a page index, or closed on its `"front"` (default) or `"back"`. */
  readonly defaultPage?: SketchbookStart;
  /** Two pages side by side, one at a time, or `"auto"` (default): one below `singleBelow`. */
  readonly layout?: Layout | "auto";
  /** With `layout="auto"`, one page at a time when the book's box is narrower (px). Default 720. */
  readonly singleBelow?: number;
  /**
   * `"width"` (default): the book fits the width it's given, its height follows. `"contain"`:
   * it also fits the height of its box, which must have one (e.g. a full-screen dialog).
   */
  readonly fit?: "width" | "contain";
  /** A page's width over its height. Default 0.71. */
  readonly pageRatio?: number;
  /** The widest a page grows, in pixels. Default 520. */
  readonly maxPageWidth?: number;
  /**
   * The tallest the book grows (its outer height, boards and focus ring included), in pixels.
   * `"viewport"`: the window's height, so the book never scrolls out of view (the page width
   * shrinks to fit). `"none"`: no cap. Default `"viewport"`.
   */
  readonly maxHeight?: number | "viewport" | "none";
  /**
   * Reduced motion: every move becomes a short fade, and nothing follows the pointer. Default:
   * the device's setting, followed live.
   */
  readonly reduceMotion?: boolean;
  /** The feel: durations, thresholds and sizes, any of the core's `Settings`. */
  readonly settings?: Partial<Settings>;
  readonly labels?: SketchbookLabels;
  /**
   * The reading direction. `"rtl"`: a right-to-left book, as in Arabic or Hebrew. Its spine is on
   * the right, its pages turn from left to right and ← goes forward. It's the element's `dir` too,
   * so what's on the pages reads that way. Default: left to right.
   */
  readonly dir?: "ltr" | "rtl";
  /** Names the book (instead of `labels.book`). */
  readonly "aria-label"?: string;
  /** Names the book by another element's id. */
  readonly "aria-labelledby"?: string;
  /** After each call or drag lands, once the book is first laid out, and on a layout change. */
  readonly onChange?: (state: SketchbookState) => void;
  readonly className?: string;
  readonly style?: CSSProperties;
  /** The book's moves (`SketchbookHandle`). */
  readonly ref?: Ref<SketchbookHandle>;
}
