import {
  bookShift,
  closedSide,
  convertPosition,
  pageEdges,
  pageInfo,
  planGoTo,
  planStep,
  positionOfPage,
  type Book,
} from "../core/book";
import { type Settings } from "../core/defaults";
import {
  boardAngle,
  boardGround,
  fold,
  mixGround,
  singleGround,
  type SwingGround,
} from "../core/geometry";
import type { Board, Corner, Direction, Layout, Move, Point, Size } from "../core/types";
import {
  boardSides,
  edgesInTurn,
  edgeLeaves,
  facesPosition,
  singleRest,
  mountedFaces,
  type BoardSides,
  type MountedFace,
  type TurnInPlay,
} from "./faces";
import { boardSquare, type Square } from "./fit";
import type { BoardMove, Player, SlideMove, Stage, TurnMove } from "./player";
import {
  boardStyle,
  edgeStyle,
  placeStyle,
  ringInsets,
  singleFlapOpacity,
  slideCoverOpacity,
  turnStyle,
  type EdgeStyle,
  type StripStyle,
} from "./styles";

/**
 * What the components share beside the player and the gestures: the handle's types and moves, the
 * keyboard, what a view shows (`drawingOf`), and the stage that draws a move's frames on the
 * book's elements. Framework-free: a component mounts the markup and commits the views.
 */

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
 * The book's moves (React's `ref`, or the Angular component itself). Each returns a promise:
 * `true` once the move has played,
 * `false` if there was nothing to do, or it was replaced by a later call or cancelled. A call
 * made during a move waits for it to end; only the latest waiting call is kept. In React it
 * rejects if your `onChange` or `labels.status` throws; in Angular, only if `labels.status` does
 * (an error in a `(stateChange)` handler goes to `ErrorHandler`).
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

/** What's on screen: where the book rests, and the move being drawn over it, if any. */
export interface View {
  /** Bumped on every change, so a commit can be awaited. */
  readonly id: number;
  readonly at: number;
  readonly move:
    | { readonly type: "turn"; readonly turn: TurnInPlay; readonly peek: boolean }
    | BoardMove
    | SlideMove
    | null;
}

/** The first open position (`open()`, Home) or the last (End). */
const openAt =
  (last: boolean) =>
  (book: Book, at: number, reduced: boolean): readonly Move[] =>
    planGoTo(book, at, last ? book.lastOpen : 1, { reduceMotion: reduced });

/** The position a book opens at: an index past either end opens on the nearest page. */
export const startAt = (book: Book, start: SketchbookStart): number => {
  if (start === "front") return 0;
  if (start === "back") return book.closedBack;
  if (book.pageCount === 0) return 0;
  return positionOfPage(book, Math.min(book.pageCount - 1, Math.max(0, Math.floor(start))));
};

/** A position kept when the page count changes: closed stays closed, open stays in range. */
export const keepPosition = (from: Book, at: number, to: Book): number => {
  if (from.layout !== to.layout) return convertPosition(from, Math.min(at, from.closedBack), to);
  if (at >= from.closedBack) return to.closedBack;
  return Math.min(at, to.lastOpen);
};

/** The public state at a position. */
export const stateOf = (book: Book, at: number): SketchbookState => {
  const info = pageInfo(book, at);
  return {
    closed: info.closed,
    pages: info.pages,
    inside: info.inside,
    total: info.total,
    layout: book.layout,
    canPrev: at > 0,
    canNext: at < book.closedBack,
  };
};

/** The line read after a move, unless `labels.status` writes it. */
export const defaultStatus = (s: SketchbookState): string => {
  if (s.closed) return s.closed === "front" ? "Front cover" : "Back cover";
  if (s.inside) return s.inside === "front" ? "Inside front cover" : "Inside back cover";
  const [a, b] = s.pages;
  if (a === undefined) return "Blank page";
  if (b === undefined) return `Page ${a + 1} of ${s.total}`;
  return `Pages ${a + 1}–${b + 1} of ${s.total}`;
};

/**
 * One page at a time, the focus ring's footprint at rest at `at`: the boards and the page in the
 * frame, never a page beside a board's inside (outside a phone's frame); a page keeps the
 * board's square on its outer side, so the ring clears the page-block edge.
 */
const ringAt = (book: Book, at: number, pw: number, sq: number): SwingGround => {
  const r = singleRest(book, at);
  return singleGround(
    r.left === "board" ? "board" : null,
    at === 1 || !r.right ? null : "board",
    pw,
    sq,
  );
};

/** The focus ring's edges during a move, around the book's footprint (see ringInsets). */
const setRing = (bookEl: HTMLElement, g: SwingGround) => {
  const [left, right] = ringInsets(g);
  bookEl.style.setProperty("--sb-ring-l", left);
  bookEl.style.setProperty("--sb-ring-r", right);
};

/** The book's keys, for `aria-keyshortcuts`. */
export const KEYS = "ArrowLeft ArrowRight Home End";
/** Keys pressed in these stay theirs: a field, or a widget with its own arrow keys. */
const OWN_KEYS: string =
  "input,textarea,select,[contenteditable]:not([contenteditable=false])," +
  "slider tablist radiogroup listbox menu menubar spinbutton textbox combobox tree grid toolbar"
    .split(" ")
    .map((role) => `[role=${role}]`)
    .join(",");

/** The handle's moves, and the keys that play them. */
export interface Navigation {
  readonly moves: Omit<SketchbookHandle, "state">;
  /** A key pressed in `root` (the book's root): plays its move, unless the key is someone else's. */
  keyDown(event: KeyboardEvent, root: Element): void;
}

/**
 * The moves every component offers. Each is planned when it starts, not when it's called: a
 * call that waited plays against the layout, the page count and the motion setting of then.
 * `flip`: -1 for a right-to-left book, where ← goes forward, else 1.
 */
export function navigation(
  player: () => Player | null,
  book: () => Book,
  reduced: () => boolean,
  flip: () => Direction,
): Navigation {
  const run = (plan: ReturnType<typeof openAt>) =>
    player()?.run((at) => plan(book(), at, reduced())) ?? Promise.resolve(false);
  const step = (dir: Direction) =>
    run((b, at, reduceMotion) => planStep(b, at, dir, { reduceMotion }));
  const moves: Navigation["moves"] = {
    next: () => step(1),
    prev: () => step(-1),
    open: () => run(openAt(false)),
    close: () => run((b, at, reduceMotion) => planGoTo(b, at, 0, { reduceMotion })),
    async goToPage(index) {
      positionOfPage(book(), index); // a page it doesn't have: a RangeError
      return run((b, at, reduceMotion) =>
        b.pageCount
          ? planGoTo(b, at, positionOfPage(b, Math.min(index, b.pageCount - 1)), { reduceMotion })
          : [],
      );
    },
  };
  return {
    moves,
    keyDown(e, root) {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.target instanceof Element && e.target !== root && e.target.closest(OWN_KEYS)) return;
      if (e.key === "ArrowRight") void step(flip());
      else if (e.key === "ArrowLeft") void step(-flip() as Direction);
      else if (e.key === "Home" || e.key === "End") void run(openAt(e.key === "End"));
      else return;
      e.preventDefault();
    },
  };
}

/** What a frame is drawn from: the book, its sizes, and where it rests. */
export interface Drawing {
  readonly book: Book;
  readonly settings: Readonly<Settings>;
  readonly page: Size;
  readonly spineX: number;
  readonly at: number;
}

/** What a component renders for a view: the faces to mount, and the book's attributes. */
export interface Drawn {
  readonly turn: TurnInPlay | null;
  readonly swing: BoardMove | null;
  readonly slide: SlideMove | null;
  /** The side the book is closed on at rest. */
  readonly closed: Board | null;
  /** The same once the board in play has landed. */
  readonly shownClosed: Board | null;
  readonly faces: readonly MountedFace[];
  readonly sides: BoardSides;
  readonly single: boolean;
  /** One page at a time: the front board's inside is showing. */
  readonly frontInside: boolean;
  /** One page at a time: the focus ring's insets at rest. */
  readonly ringRest: readonly [string, string] | null;
  /** The book's offset, in page widths (a closed book centres its board). */
  readonly shift: number;
  readonly square: Square;
  readonly peek: boolean;
  /** A move is playing: everything is out of reach (a peek leaves the pages as they are). */
  readonly moving: boolean;
  readonly left: EdgeStyle;
  readonly right: EdgeStyle;
}

/** Reads a view as what to render. */
export function drawingOf(
  { book, page, settings }: Pick<Drawing, "book" | "page" | "settings">,
  view: View,
): Drawn {
  const turn = view.move?.type === "turn" ? view.move.turn : null;
  const swing = view.move?.type === "board" ? view.move : null;
  const slide = view.move?.type === "slide" ? view.move : null;
  // A swinging board or a slide eases the page edges and the gutter to where it lands, alongside.
  const shownAt = swing?.to ?? slide?.to ?? view.at;
  const at = Math.min(view.at, book.closedBack);
  const closed = closedSide(book, at);
  const shownClosed = closedSide(book, Math.min(shownAt, book.closedBack));
  const faces = mountedFaces(
    book,
    Math.min(facesPosition(book, view.at, swing?.to ?? null), book.closedBack),
    turn,
  );
  const sides = boardSides(book, at);
  // One page at a time, the back board always shows (open, it lies under the pages, its edge
  // around them, as on two pages); the front board shows its inside only at position 1 (fading
  // in as the book slides to it, out as it slides away).
  const single = book.layout === "single";
  const frontInside = single && shownAt === 1;
  const square = boardSquare(page, settings);
  const ringRest = single ? ringInsets(ringAt(book, at, page.width, square.x)) : null;
  const shift = bookShift(book, at);

  const peek = view.move?.type === "turn" && view.move.peek;
  // A turning page has left its side already, from the moment its corner lifts (a peek too).
  const edges = turn
    ? edgesInTurn(book, view.at, turn)
    : pageEdges(book, Math.min(shownAt, book.closedBack));
  // A move makes everything inert; a peek leaves the pages as they are.
  const moving = view.move !== null && !peek;
  // An edge stands for the leaves under the page showing, one line each.
  const edge = (share: number) => {
    const e = edgeLeaves(book, share, shownClosed !== null);
    return edgeStyle(e.share, page.width, settings, e.leaves);
  };
  const left = edge(edges.left);
  const right = edge(single && shownClosed === "back" ? 0 : edges.right);
  return {
    turn,
    swing,
    slide,
    closed,
    shownClosed,
    faces,
    sides,
    single,
    frontInside,
    ringRest,
    shift,
    square,
    peek,
    moving,
    left,
    right,
  };
}

/** The player's stage on a book's elements, and what a component calls once it has committed. */
export interface BrowserStage extends Stage {
  /**
   * After a view is on screen: clears what the last move drew (CSS places everything at rest and
   * at a move's start), and finds the faces the next frames draw. `atRest`: no move is playing.
   */
  bind(atRest: boolean): void;
  /**
   * After a change at rest: a glide (the book easing to a new place: a resize, a layout or fit
   * change, a stopped swing) passes the frame like a swing. The root says so while it runs, so
   * the frame's sideways clip waits (style.css).
   */
  glide(): void;
}

/**
 * A stage drawing on the book's own elements, found by their place in the markup: the pages'
 * content is the project's, and may use any class name.
 * `live` gives the latest values; `show` commits a view and resolves once it's on screen.
 */
export function createBrowserStage(
  live: () => Drawing,
  bookElement: () => HTMLElement | null,
  ready: Promise<void>,
  show: (change: (v: View) => Omit<View, "id">) => Promise<void>,
): BrowserStage {
  const element = (path: string) =>
    bookElement()?.querySelector<HTMLElement>(`:scope > ${path}`) ?? null;
  const face = (place: string) => element(`.sb-pages > [data-place="${place}"]`);
  /**
   * A part's children of one class. The last ones are the book's shading: a page's content comes
   * before it and may use the class too. Other elements a project's code adds are left alone.
   */
  const named = (parent: HTMLElement, name: string) =>
    [...(parent.children as HTMLCollectionOf<HTMLElement>)].filter((c) =>
      c.classList.contains(name),
    );

  // The elements this move has drawn on, for `bind` to clear: the pages' content is never touched.
  const drawn = new Set<HTMLElement>();
  const draw = (el: HTMLElement) => {
    drawn.add(el);
    return el.style;
  };
  let front: HTMLElement | null = null;
  let flapBox: HTMLElement | null = null;
  const bind = (atRest: boolean) => {
    const bookEl = bookElement();
    // The ring's per-frame edges go when the move lands (a move's start keeps its first ones).
    if (bookEl) {
      bookEl.style.transform = "";
      if (atRest) {
        bookEl.style.removeProperty("--sb-ring-l");
        bookEl.style.removeProperty("--sb-ring-r");
      }
    }
    drawn.forEach((el) => el.removeAttribute("style"));
    drawn.clear();
    front = face("front")?.firstElementChild as HTMLElement | null;
    flapBox = face("flap");
  };
  const setStrip = (el: HTMLElement | null | undefined, style: StripStyle | null) => {
    if (!el) return;
    if (style) Object.assign(draw(el), style);
    else draw(el).width = "0";
  };
  const keepFocus = () => {
    const root = bookElement()?.parentElement;
    if (root?.contains(document.activeElement)) root.focus({ preventScroll: true });
  };
  /**
   * The focus ring's footprint in a move: the book's, but on one page the boards'
   * alone (page 1 lies outside the frame on the inside front board). `t`: a swing's angle in
   * degrees, or a slide's progress (0…1).
   */
  const ringGround = (move: BoardMove | SlideMove, t: number, at: number): SwingGround => {
    const { book, page, settings } = live();
    const sq = boardSquare(page, settings).x;
    const single = book.layout === "single";
    if (move.type === "slide") {
      return mixGround(ringAt(book, at, page.width, sq), ringAt(book, move.to, page.width, sq), t);
    }
    if (!single) return boardGround(move.board, t, page.width, sq, book.layout);
    // One page: the board's reach either side of the spine, no page beside it.
    const left = boardGround("front", t, page.width, sq, book.layout);
    const right = boardGround("back", t, page.width, sq, book.layout);
    return { ...left, groundRight: right.groundRight, squareRight: right.squareRight };
  };
  let glides = 0;
  return {
    ready: () => ready,
    bind,
    glide: () => {
      const bookEl = bookElement();
      const run = bookEl
        ?.getAnimations?.()
        .find((a) => (a as CSSTransition).transitionProperty === "transform");
      if (!run) return;
      const id = ++glides;
      const mark = (on: boolean) => bookEl!.parentElement?.toggleAttribute("data-gliding", on);
      mark(true);
      const done = () => void (glides === id && mark(false));
      run.finished.then(done, done);
    },
    size: live,
    begin: (move, options) => {
      const peek = options?.peek ?? false;
      if (!peek) keepFocus(); // a peek leaves the pages as they are
      // The ring's first frame of a swing or a slide: where the book's box starts.
      const bookEl = bookElement();
      if (bookEl && move.type !== "turn") {
        const start = move.type === "board" ? boardAngle(move.board, move.open, 0) : 0;
        setRing(bookEl, ringGround(move, start, live().at));
      }
      return show((v) => ({
        at: v.at,
        move: move.type === "turn" ? { type: "turn", turn: move, peek } : move,
      }));
    },
    turn: (move: TurnMove, corner: Point, which: Corner) => {
      const flap = flapBox?.firstElementChild as HTMLElement | null;
      const castBox = element(".sb-pages > .sb-castbox");
      if (!front || !flap || !flapBox || !castBox) return; // not mounted yet
      const { page: size, spineX: spine, book } = live();
      const crease = fold(corner, which, size);
      const s = turnStyle(crease, move.dir, size, spine);
      draw(front).clipPath = s.frontClip;
      setStrip(named(front, "sb-strip").pop(), s.frontShade);
      const [wide, near] = named(castBox, "sb-strip");
      setStrip(wide, s.castWide);
      setStrip(near, s.castNear);
      draw(castBox).left = `${move.dir > 0 ? spine : 0}px`;
      if (!s.flap) {
        draw(flap).visibility = "hidden";
        draw(flapBox).filter = "none";
        draw(flapBox).bottom = "";
        return;
      }
      draw(flap).visibility = "visible";
      draw(flap).transform = s.flap.transform;
      draw(flap).clipPath = s.flap.clip;
      draw(flapBox).filter = s.flap.shadow;
      // The flap's paper is a whole page moved by its transform: its clip-path hides the rest,
      // but the browser still counts the whole moved box in how far the page around the book
      // scrolls. So its box clips it (style.css), from a page width above the page (no turn
      // lifts a corner that far) to 2 px below it, or down to the paper you see when it goes
      // lower. Written only when that changes: a peek, a hold, and a turn by the bottom corner
      // from its place (a click, a key, a swipe) stay on the page, within a hair of floating
      // point.
      const bottom = s.flap.below > 1 ? `-${Math.ceil(s.flap.below) + 2}px` : "";
      if (flapBox.style.bottom !== bottom) draw(flapBox).bottom = bottom;
      // One page at a time, the turned page fades as it leaves (no left page to land on),
      // except the last onto the inside back board: it lands beside it, as on the last spread.
      if (book.layout === "single" && move.under.kind !== "board") {
        draw(flapBox).opacity = singleFlapOpacity(crease, size).toFixed(3);
      }
      const [shade, edge] = named(flap, "sb-strip").slice(-2);
      setStrip(shade, s.flap.shade);
      setStrip(edge, s.flap.edge);
    },
    board: (move: BoardMove, degrees: number, shiftPx: number) => {
      const board = element(`.sb-board--${move.board}`);
      const bookEl = bookElement();
      if (!board || !bookEl) return;
      const s = boardStyle(degrees);
      draw(board).transform = s.transform;
      for (const side of named(board, "sb-side")) {
        const tint = named(side, "sb-tint").pop();
        if (tint) draw(tint).opacity = s.tint;
      }
      const castLeft = element(".sb-cast--left");
      const castRight = element(".sb-cast--right");
      if (castLeft) draw(castLeft).opacity = s.castLeft;
      if (castRight) draw(castRight).opacity = s.castRight;
      bookEl.style.transform = placeStyle(shiftPx);
      setRing(bookEl, ringGround(move, degrees, live().at));
    },
    slide: (move: SlideMove, shiftPx: number, e: number) => {
      const bookEl = bookElement();
      if (!bookEl) return;
      bookEl.style.transform = placeStyle(shiftPx);
      setRing(bookEl, ringGround(move, e, live().at));
      // The inside of the front board fades with the slide, leaving or coming back.
      const o = slideCoverOpacity(e, move.to !== 1).toFixed(3);
      const board = element(".sb-board--front");
      if (board) for (const side of named(board, "sb-side")) draw(side).opacity = o;
    },
    fade: (out, to) => {
      if (out) keepFocus();
      const bookEl = bookElement();
      if (!bookEl) return;
      // The boards and edges fade too only if the book's outline changes.
      const { book, at: now } = live();
      const at = Math.min(now, book.closedBack);
      const outline =
        closedSide(book, at) !== closedSide(book, to) ||
        bookShift(book, at) !== bookShift(book, to);
      // The root fades: the whole book fades as one layer (see style.css).
      const root = bookEl.parentElement;
      if (out) {
        bookEl.setAttribute("data-fading", outline ? "outline" : "");
        root?.setAttribute("data-fading", "");
      } else {
        // Style the landing first, transitions off, so the book doesn't glide to its new place.
        void getComputedStyle(bookEl).transform;
        bookEl.removeAttribute("data-fading");
        root?.removeAttribute("data-fading");
      }
    },
    land: (at) => {
      // A peek lying back down took nothing away: focus on its page stays there.
      if (!bookElement()?.hasAttribute("data-peek")) keepFocus();
      return show(() => ({ at, move: null }));
    },
  };
}
