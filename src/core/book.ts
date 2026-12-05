import type { Settings } from "./defaults";
import type { Board, Direction, Face, Layout, Move, Turn } from "./types";

/**
 * The book as positions and moves, with no DOM. A position is a plain number:
 *
 * - Two pages side by side (`"spread"`): 0 = closed on the front; 1…`lastOpen` = the open
 *   spreads (the first shows the inside of the front board on the left, the last the inside
 *   of the back board on the right); `lastOpen + 1` = closed on the back.
 * - One page at a time (`"single"`): 0 = closed; 1 = the inside of the front board; 2…n + 1 =
 *   the pages; n + 2 = the inside of the back board (the last page turned away, as on the last
 *   spread); n + 3 = closed on the back. Between the inside front board and page 1 the book
 *   slides across (they face each other: no paper turns).
 *
 * The plan functions return the moves to play, in order: a board swings, a page turns, the
 * book slides (one page at a time) or fades (far jumps, reduced motion). Whoever draws the book plays
 * them.
 */

/** A book's shape: its layout, its pages, and every face of paper in order. */
export interface Book {
  readonly layout: Layout;
  /** The pages given (a blank page added to an odd count isn't one of them). */
  readonly pageCount: number;
  /**
   * Spread: the inside of the front board, the pages (and a blank one if their count is
   * odd), the inside of the back board. Single: the same, with no blank page.
   */
  readonly faces: readonly Face[];
  /** The last open position. */
  readonly lastOpen: number;
  /** The position closed on the back (`lastOpen + 1`). */
  readonly closedBack: number;
}

/** Options for a move: with `reduceMotion`, every move is a short fade. */
export interface MoveOptions {
  readonly reduceMotion?: boolean;
}

const page = (index: number): Face => Object.freeze({ kind: "page", index });
const BLANK: Face = Object.freeze({ kind: "blank" });
const FRONT: Face = Object.freeze({ kind: "board", board: "front" });
const BACK: Face = Object.freeze({ kind: "board", board: "back" });

/**
 * A book of `pageCount` pages, laid out side by side or one at a time. On two pages, an odd
 * count gets a blank page before the back board: each leaf of paper has two sides.
 */
export function createBook(options: { readonly pageCount: number; readonly layout: Layout }): Book {
  const { pageCount, layout } = options;
  if (!Number.isInteger(pageCount) || pageCount < 0) {
    throw new RangeError(`A sketchbook needs a whole number of pages ≥ 0 (got ${pageCount})`);
  }
  const pages = Array.from({ length: pageCount }, (_, i) => page(i));
  if (layout === "single") {
    return Object.freeze({
      layout,
      pageCount,
      faces: Object.freeze([FRONT, ...pages, BACK]),
      lastOpen: pageCount + 2,
      closedBack: pageCount + 3,
    });
  }
  const faces: Face[] = [FRONT, ...pages, ...(pageCount % 2 ? [BLANK] : []), BACK];
  const lastOpen = faces.length / 2;
  return Object.freeze({
    layout,
    pageCount,
    faces: Object.freeze(faces),
    lastOpen,
    closedBack: lastOpen + 1,
  });
}

/** Whether `at` is a position of this book. */
export function isPosition(book: Book, at: number): boolean {
  return Number.isInteger(at) && at >= 0 && at <= book.closedBack;
}

const assertPosition = (book: Book, at: number) => {
  if (!isPosition(book, at)) {
    throw new RangeError(`Not a position of this book: ${at} (0…${book.closedBack})`);
  }
};

/** The board showing when the book is closed at `at`, or null when it's open. */
export function closedSide(book: Book, at: number): Board | null {
  assertPosition(book, at);
  return at === 0 ? "front" : at === book.closedBack ? "back" : null;
}

/** The faces lying open at a position. */
export interface OpenFaces {
  readonly left: Face | null;
  readonly right: Face | null;
}

/**
 * What lies open at `at`. Closed on the front, the first page waits under the board (on the
 * right), ready for the board to swing; closed on the back, nothing shows.
 */
export function facesAt(book: Book, at: number): OpenFaces {
  assertPosition(book, at);
  const f = book.faces;
  if (at === book.closedBack) return { left: null, right: null };
  if (book.layout === "single") {
    // Closed on the front, page 1 waits under the board; on the inside front board it lies to
    // the right of the frame, as on the first spread (with no pages, nothing does).
    const first = f[1]?.kind === "page" ? f[1] : null;
    if (at === 0) return { left: null, right: first };
    if (at === 1) return { left: f[0]!, right: first };
    // On the inside back board, the last page lies left of it, as on the last spread.
    const last = f[book.pageCount]?.kind === "page" ? f[book.pageCount]! : null;
    if (at === book.lastOpen) return { left: last, right: f[at - 1] ?? null };
    return { left: null, right: f[at - 1] ?? null };
  }
  if (at === 0) return { left: null, right: f[1] ?? null };
  return { left: f[2 * at - 2] ?? null, right: f[2 * at - 1] ?? null };
}

/**
 * The page turn from `at` toward `dir`: what lifts, its back, and what it uncovers. Null when
 * no paper turns that way (a board swings instead, or the book ends). A turn started by a key
 * or a click lifts the bottom corner, from `cornerRest` to `cornerTurned`; a drag lifts the
 * corner grabbed.
 */
export function turnAt(book: Book, at: number, dir: Direction): Turn | null {
  assertPosition(book, at);
  const f = book.faces;
  if (book.layout === "single") {
    // No paper turns onto the inside front board (the book slides there). A page's back is
    // blank, except the last page's onto the inside back board: it lands left of it, shown, as
    // on the last spread.
    const back = (page: Face, under: Face) => (under.kind === "board" ? page : BLANK);
    if (dir > 0 && at >= 2 && at < book.lastOpen) {
      const page = f[at - 1]!;
      return { dir: 1, front: page, flap: back(page, f[at]!), under: f[at]!, reverse: false };
    }
    if (dir < 0 && at >= 3 && at <= book.lastOpen) {
      const page = f[at - 2]!;
      const under = f[at - 1]!;
      return { dir: 1, front: page, flap: back(page, under), under, reverse: true };
    }
    return null;
  }
  if (dir > 0 && at >= 1 && at < book.lastOpen) {
    return {
      dir: 1,
      front: f[2 * at - 1]!,
      flap: f[2 * at]!,
      under: f[2 * at + 1]!,
      reverse: false,
    };
  }
  if (dir < 0 && at >= 2 && at <= book.lastOpen) {
    return {
      dir: -1,
      front: f[2 * at - 2]!,
      flap: f[2 * at - 3]!,
      under: f[2 * at - 4]!,
      reverse: false,
    };
  }
  return null;
}

/**
 * One step from `at` toward `dir`: the front board opens from closed and closes at the first
 * position; the back board closes from the inside of the back board (the last spread, or on
 * one page the last page turned away); otherwise a page turns. With reduced motion, a fade; and on
 * one page with no pages at all, a fade too.
 */
export function planStep(
  book: Book,
  at: number,
  dir: Direction,
  options: MoveOptions = {},
): Move[] {
  assertPosition(book, at);
  const to = at + dir;
  if (!isPosition(book, to)) return [];
  const single = book.layout === "single";
  if (options.reduceMotion || (single && book.pageCount === 0)) return [{ type: "fade", to }];
  if (dir > 0 && at === 0) return [{ type: "board", board: "front", open: true, to }];
  if (dir < 0 && at === 1) return [{ type: "board", board: "front", open: false, to }];
  if (dir > 0 && at === book.lastOpen) return [{ type: "board", board: "back", open: false, to }];
  if (dir < 0 && at === book.closedBack) return [{ type: "board", board: "back", open: true, to }];
  if (single && (at === 1 ? dir > 0 : at === 2 && dir < 0)) return [{ type: "slide", to }];
  const turn = turnAt(book, at, dir);
  return turn ? [{ type: "turn", to, ...turn }] : [];
}

/**
 * The way from `at` to `target`: from closed, the front board opens first; a target more than
 * one step away is reached by a fade to the position before it, then one real step (a turn,
 * a slide or a board). One page, closing from a page: a fade to page 1, the slide back to the
 * inside front board, then its swing. With reduced motion, one fade.
 */
export function planGoTo(
  book: Book,
  at: number,
  target: number,
  options: MoveOptions = {},
): Move[] {
  assertPosition(book, at);
  assertPosition(book, target);
  if (target === at) return [];
  if (options.reduceMotion) return [{ type: "fade", to: target }];
  const moves: Move[] = [];
  let now = at;
  if (now === 0) {
    moves.push(...planStep(book, 0, 1));
    now = 1;
    if (target === now) return moves;
  }
  const dir: Direction = target > now ? 1 : -1;
  // One page, closing from a page: back to the inside front board by its slide, not a fade.
  if (book.layout === "single" && target === 0 && now >= 2 && book.pageCount > 0) {
    if (now > 2) moves.push({ type: "fade", to: 2 });
    moves.push(...planStep(book, 2, -1), ...planStep(book, 1, -1));
    return moves;
  }
  if (Math.abs(target - now) > 1) {
    moves.push({ type: "fade", to: target - dir });
    now = target - dir;
  }
  moves.push(...planStep(book, now, dir));
  return moves;
}

/**
 * Closing the book: from far in, a fade back to the first position, then the front board
 * closes (one page: a fade to page 1, the slide back, then the swing). Closed on either side
 * already: nothing. With reduced motion, one fade.
 */
export function planClose(book: Book, at: number, options: MoveOptions = {}): Move[] {
  assertPosition(book, at);
  if (at === 0 || at === book.closedBack) return [];
  if (options.reduceMotion) return [{ type: "fade", to: 0 }];
  if (book.layout === "single" && at >= 2 && book.pageCount > 0) return planGoTo(book, at, 0);
  const moves: Move[] = at > 1 ? [{ type: "fade", to: 1 }] : [];
  return [...moves, ...planStep(book, 1, -1)];
}

/** How thick the page block is on each side (0…1): the pages already read and still to read. */
export interface PageEdges {
  readonly left: number;
  readonly right: number;
}

/**
 * The page block's edges at `at`: all on the right closed on the front, all on the left closed
 * on the back (on one page at a time, none there: the back board stands alone).
 */
export function pageEdges(book: Book, at: number): PageEdges {
  assertPosition(book, at);
  const single = book.layout === "single";
  const closed = closedSide(book, at);
  if (closed === "front") return { left: 0, right: 1 };
  if (closed === "back") return { left: single ? 0 : 1, right: 0 };
  if (single) {
    // The pages under the one showing (page 1's on the inside front board, where it lies; on
    // the inside back board, the last page's, on the left).
    const n = book.pageCount;
    if (n === 0) return { left: 0, right: 0 };
    if (at === book.lastOpen) return { left: (n - 1) / n, right: 0 };
    return { left: 0, right: Math.max(0, n + 1 - Math.max(at, 2)) / n };
  }
  const total = book.closedBack;
  const right = total > 2 ? Math.min(1, Math.max(0, (total - 1 - at) / (total - 2))) : 0.5;
  return { left: 1 - right, right };
}

/**
 * How far the book sits off-centre, in page widths: a closed book centres its one board. On one
 * page the frame is the right page: on the inside front board and closed on the back, the board
 * lies a page to the left of the spine, so the book slides a whole page (on two pages, half).
 */
export function bookShift(book: Book, at: number): number {
  const closed = closedSide(book, at);
  if (book.layout === "single") return closed === "back" || at === 1 ? 1 : 0;
  return closed === "front" ? -0.5 : closed === "back" ? 0.5 : 0;
}

/** What's readable at a position, for a live "pages 3–4 of 52" line. */
export interface PageInfo {
  /** The board showing, if closed. */
  readonly closed: Board | null;
  /** The pages showing (0-based), left to right. */
  readonly pages: readonly number[];
  /** The board whose inside is what's read, when no page is (one page at a time, or an odd last spread). */
  readonly inside: Board | null;
  /** How many pages the book has. */
  readonly total: number;
}

/** The pages readable at `at` (a board's inside and a blank page aren't pages). */
export function pageInfo(book: Book, at: number): PageInfo {
  const closed = closedSide(book, at);
  const { left, right } = facesAt(book, at);
  // One page on the inside front board: page 1 lies outside the frame, not read.
  // One page on a board's inside: the page beside it lies outside the frame, not read.
  const hidden =
    closed !== null || (book.layout === "single" && (at === 1 || at === book.lastOpen));
  const pages = hidden ? [] : [left, right].flatMap((f) => (f?.kind === "page" ? [f.index] : []));
  const inside = closed || pages.length ? null : at === 1 ? "front" : "back";
  return { closed, pages, inside, total: book.pageCount };
}

/** The open position that shows page `index` (0-based), e.g. for a chapter tab. */
export function positionOfPage(book: Book, index: number): number {
  if (!Number.isInteger(index) || index < 0 || index >= book.pageCount) {
    throw new RangeError(`Not a page of this book: ${index} (0…${book.pageCount - 1})`);
  }
  return book.layout === "single" ? index + 2 : Math.floor((index + 1) / 2) + 1;
}

/**
 * The same place in another layout (a phone turned): closed stays closed on its side; an open
 * spread goes to its right page, else its left one, else the last page.
 */
export function convertPosition(from: Book, at: number, to: Book): number {
  assertPosition(from, at);
  const closed = closedSide(from, at);
  if (closed === "front") return 0;
  if (closed === "back") return to.closedBack;
  // An inside with no page read goes to that inside (a spread's first or last, one page's).
  const { inside } = pageInfo(from, at);
  if (inside) return inside === "front" ? 1 : to.lastOpen;
  if (to.pageCount === 0) return 1; // no page: the first open position, both insides
  const { left, right } = facesAt(from, at);
  const shown = [right, left].find((f) => f?.kind === "page");
  const index = shown?.kind === "page" ? shown.index : to.pageCount - 1;
  return positionOfPage(to, Math.min(index, to.pageCount - 1));
}

/**
 * How long a move takes with these settings: a turn (or, on one page, the previous page coming
 * back), a board's swing or the book's slide (quicker on one page), or a fade.
 */
export function moveDuration(
  book: Book,
  move: Move,
  settings: Pick<Settings, "turnMs" | "reverseTurnMs" | "boardMs" | "boardSingleMs" | "fadeMs">,
): number {
  if (move.type === "fade") return settings.fadeMs;
  if (move.type === "board" || move.type === "slide") {
    return book.layout === "single" ? settings.boardSingleMs : settings.boardMs;
  }
  return move.reverse ? settings.reverseTurnMs : settings.turnMs;
}
