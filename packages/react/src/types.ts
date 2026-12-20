import type { CSSProperties, ReactNode, Ref } from "react";
import type { Settings } from "../../core/src/defaults";
import type { Layout } from "../../core/src/types";
import type {
  SketchbookHandle,
  SketchbookLabels,
  SketchbookStart,
  SketchbookState,
} from "../../browser/src/stage";

export type { SketchbookHandle, SketchbookLabels, SketchbookStart, SketchbookState };

export interface SketchbookProps {
  /** One node per page, in order. Only the pages on screen (and those turning) are mounted. */
  readonly pages: readonly ReactNode[];
  /** The front board's outside. */
  readonly cover?: ReactNode;
  /** The front board's inside: left of the first spread, or one page at a time before page 1. */
  readonly insideCover?: ReactNode;
  /** The back board's inside: right of the last spread, or one page at a time after the last page. */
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
