import { closedSide, facesAt, pageEdges, type Book, type PageEdges } from "../../core/src/book";
import type { Direction, Face, Turn } from "../../core/src/types";

/**
 * Where a mounted face lies: in a slot (`left`, `right`), or lifting in a turn (`front`, the
 * side folding over; `flap`, its back).
 */
export type Place = "left" | "right" | "front" | "flap";

/** A face of paper to mount: its stable key, what it shows, where it lies. */
export interface MountedFace {
  /** Stable across places, so a face moving from a turn into a slot is never remounted. */
  readonly key: string;
  readonly face: Face;
  readonly place: Place;
  /** The side of the spine it's drawn as (its gutter shading): the flap is the other side. */
  readonly side: "left" | "right";
}

/** A page turn in play: the core's turn faces, and the side it lifts from. */
export type TurnInPlay = Pick<Turn, "dir" | "front" | "flap" | "under" | "reverse">;

/** A face's key: a page by its index; the blank page; the blank back of a page on a phone. */
const keyOf = (face: Face, back = false): string | null => {
  // A page's own back (the last page landing beside the inside back board) is its own face.
  if (face.kind === "page") return back ? `p${face.index}b` : `p${face.index}`;
  if (face.kind === "blank") return back ? "back" : "blank";
  return null; // a board's inside is the board itself: no paper face
};

const sideOf = (dir: Direction): "left" | "right" => (dir > 0 ? "right" : "left");

/**
 * The faces to mount at `at`, and during a turn: the slot on the turning side shows what it
 * uncovers, the turning face and its back lie over it. After the turn lands, the back becomes
 * the other slot's face and the uncovered one stays: no face is mounted twice. In reading order,
 * the left side's faces then the right's, the turning page's back last: a corner only peeking
 * leaves both pages in use, for Tab and screen readers too.
 */
export function mountedFaces(book: Book, at: number, turn: TurnInPlay | null): MountedFace[] {
  const out: MountedFace[] = [];
  const add = (face: Face | null, place: Place, side: "left" | "right", back = false) => {
    const key = face && keyOf(face, back);
    if (face && key) out.push({ key, face, place, side });
  };
  const open = facesAt(book, at);
  if (!turn) {
    add(open.left, "left", "left");
    add(open.right, "right", "right");
    return out;
  }
  const lifting = sideOf(turn.dir);
  const other = turn.dir > 0 ? "left" : "right";
  const rest = other === "left" ? open.left : open.right;
  // A page turning back from its slot (one page: the last page, beside the inside back board)
  // is the turn's front: not mounted twice.
  const beside = rest !== turn.front ? rest : null;
  if (other === "left") add(beside, other, other);
  add(turn.under, lifting, lifting);
  add(turn.front, "front", lifting);
  if (other === "right") add(beside, other, other);
  // On a phone the paper's back is blank, and drawn as a left page.
  add(turn.flap, "flap", other, book.layout === "single");
  return out;
}

/** Which sides of the boards can be seen (and reached) at a position, at rest. */
export interface BoardSides {
  readonly frontOutside: boolean;
  readonly frontInside: boolean;
  readonly backInside: boolean;
  readonly backOutside: boolean;
}

/**
 * The boards' sides in view: the front cover while closed on it, its inside on the first
 * spread, the back's inside at the last open position (the last spread, or on one page the
 * last page turned away), the back cover while closed on it. The front board's inside shows at
 * the first open position (on one page, alone in the frame).
 */
export function boardSides(book: Book, at: number): BoardSides {
  const closed = closedSide(book, at);
  return {
    frontOutside: closed === "front",
    frontInside: at === 1,
    backInside: at === book.lastOpen,
    backOutside: closed === "back",
  };
}

/**
 * The page block's edges while a page turns, or its corner lifts under the pointer (a peek):
 * the lifted page has left its side already, and lands on the other only when the turn ends.
 * So each side shows the thinner of where the turn starts and where it lands: lifting the last
 * page leaves no edge beside the inside back board, lifting back the first one none beside the
 * inside front board.
 */
export function edgesInTurn(book: Book, at: number, turn: TurnInPlay): PageEdges {
  const to = at + (turn.reverse ? -1 : turn.dir);
  const from = pageEdges(book, Math.min(at, book.closedBack));
  const land = pageEdges(book, Math.min(Math.max(0, to), book.closedBack));
  return { left: Math.min(from.left, land.left), right: Math.min(from.right, land.right) };
}

/** What a side's page-block edge stands for: its share (0…1) and its leaves, one line each. */
export interface EdgeLeaves {
  readonly share: number;
  readonly leaves: number;
}

/**
 * The edge beside an open page shows the leaves under it, not the page's own leaf: one leaf
 * on a side, no edge. On two pages the core's share counts the top leaf, so it's taken off;
 * on one page at a time it already counts the pages under the one showing. A closed book shows
 * its whole block.
 */
export function edgeLeaves(book: Book, share: number, closed: boolean): EdgeLeaves {
  const all = Math.max(1, book.layout === "single" ? book.pageCount : book.closedBack - 2);
  const top = closed || book.layout === "single" ? 0 : 1;
  const leaves = Math.max(0, Math.round(share * all) - top);
  return { share: leaves / all, leaves };
}

/**
 * Where the pages to mount are read from: while a board swings a closed book open, the place
 * it opens to (closed on the back nothing lies open, yet the last page must be there before
 * the board clears it); otherwise where the book is.
 */
export function facesPosition(book: Book, at: number, swingTo: number | null): number {
  return swingTo !== null && closedSide(book, at) !== null ? swingTo : at;
}

/**
 * One page at a time, what lies at rest either side of the spine at `at` (for `singleGround`):
 * left, the inside of the front board (position 1), the last page (beside the inside back
 * board) or the closed back board; right, the closed front board, a page, or the inside of the
 * back board (also open with no page: the back board lies there).
 */
export function singleRest(
  book: Book,
  at: number,
): { readonly left: "board" | "page" | null; readonly right: "board" | "page" | null } {
  const closed = closedSide(book, at);
  if (closed === "back") return { left: "board", right: null };
  if (closed === "front") return { left: null, right: "board" };
  const { left, right } = facesAt(book, at);
  const kind = (f: Face | null) => (f ? (f.kind === "page" ? "page" : "board") : null);
  return { left: kind(left), right: kind(right) ?? "board" };
}
