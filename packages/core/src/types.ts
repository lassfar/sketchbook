/**
 * The shapes the core works with. Coordinates are page pixels: `x` from the spine outward
 * (0 at the spine, the page's width at its outer edge), `y` down from the top.
 */

/** A point on a page, in pixels: `x` from the spine outward, `y` down. */
export interface Point {
  readonly x: number;
  readonly y: number;
}

/** One page's size, in pixels. */
export interface Size {
  readonly width: number;
  readonly height: number;
}

/** Two pages side by side (`"spread"`), or one page at a time, as on a phone (`"single"`). */
export type Layout = "spread" | "single";

/** The corner of the outer edge being pulled: the top one or the bottom one. */
export type Corner = "top" | "bottom";

/** The book's two boards: the front cover and the back cover. */
export type Board = "front" | "back";

/** Forward (`1`) or backward (`-1`); for a turn, the side the paper lifts from (`1` = right). */
export type Direction = 1 | -1;

/**
 * What a face of paper shows: one of the pages, the inside of a board, or blank paper (the
 * back of a page on a phone, or the page added to an odd count).
 */
export type Face =
  | { readonly kind: "page"; readonly index: number }
  | { readonly kind: "board"; readonly board: Board }
  | { readonly kind: "blank" };

/** The faces one page turn shows: the side lifting, its back, and what it uncovers. */
export interface Turn {
  /** The side the paper lifts from: `1` = the right page, `-1` = the left page. */
  readonly dir: Direction;
  /** The face that lifts. */
  readonly front: Face;
  /** Its back, seen as it folds over. */
  readonly flap: Face;
  /** The face it uncovers. */
  readonly under: Face;
  /** On one page at a time, going back: the previous page comes back over the corner. */
  readonly reverse: boolean;
}

/** One step of a move, played in order: a board swings, a page turns, the book slides, or it fades. */
export type Move =
  | { readonly type: "board"; readonly board: Board; readonly open: boolean; readonly to: number }
  | ({ readonly type: "turn"; readonly to: number } & Turn)
  | { readonly type: "fade"; readonly to: number }
  /** One page at a time only: the book slides across, between the inside front cover and page 1. */
  | { readonly type: "slide"; readonly to: number };
