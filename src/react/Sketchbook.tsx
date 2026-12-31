"use client";

import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
} from "react";
import {
  bookShift,
  closedSide,
  convertPosition,
  createBook,
  pageEdges,
  pageInfo,
  planGoTo,
  planStep,
  positionOfPage,
  type Book,
} from "../core/book";
import { withDefaults } from "../core/defaults";
import {
  boardAngle,
  boardGround,
  fold,
  mixGround,
  singleGround,
  type SwingGround,
} from "../core/geometry";
import type { Board, Corner, Direction, Move, Point, Size } from "../core/types";
import {
  boardSides,
  edgesInTurn,
  edgeLeaves,
  facesPosition,
  singleRest,
  mountedFaces,
  type MountedFace,
  type TurnInPlay,
} from "./faces";
import { boardSquare, fitBook, steadyBox, type Measures } from "./fit";
import { attachGestures, scrolls } from "./gestures";
import {
  createPlayer,
  type BoardMove,
  type Player,
  type SlideMove,
  type Stage,
  type TurnMove,
} from "./player";
import {
  boardStyle,
  edgeStyle,
  placeStyle,
  ringInsets,
  singleFlapOpacity,
  slideCoverOpacity,
  turnStyle,
  type StripStyle,
} from "./styles";
import type { SketchbookHandle, SketchbookProps, SketchbookStart, SketchbookState } from "./types";
import { useReducedMotion } from "./useReducedMotion";

/** What's on screen: where the book rests, and the move being drawn over it, if any. */
interface View {
  readonly book: Book;
  /** Bumped by every `show`, so a commit can be awaited. */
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

const startAt = (book: Book, start: SketchbookStart): number => {
  if (start === "front") return 0;
  if (start === "back") return book.closedBack;
  if (book.pageCount === 0) return 0;
  return positionOfPage(book, Math.min(book.pageCount - 1, Math.max(0, Math.floor(start))));
};

/**
 * The place kept in a new book: closed stays closed, a page taken away gives the last one. With
 * pages added, or none left, the position itself is kept, in range.
 */
const keepPosition = (from: Book, at: number, to: Book): number =>
  from.layout !== to.layout ||
  at >= from.closedBack ||
  (to.pageCount && to.pageCount < from.pageCount)
    ? convertPosition(from, Math.min(at, from.closedBack), to)
    : Math.min(at, to.lastOpen);

const stateOf = (book: Book, at: number): SketchbookState => ({
  ...pageInfo(book, at),
  layout: book.layout,
  canPrev: at > 0,
  canNext: at < book.closedBack,
});

/** What a place shows, whatever comes after it. */
const placeOf = (s: SketchbookState) => [s.layout, s.closed, s.inside, s.pages[0]].join();

const defaultStatus = (s: SketchbookState): string => {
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

const KEYS = "ArrowLeft ArrowRight Home End";
/** Keys pressed in these stay theirs: a field, a player, or a widget with its own arrow keys. */
const OWN_KEYS =
  "input,textarea,select,audio,video,[contenteditable]:not([contenteditable=false])," +
  "[role=slider],[role=tablist],[role=radiogroup],[role=listbox],[role=menu],[role=menubar],[role=spinbutton],[role=textbox],[role=combobox],[role=tree],[role=grid],[role=toolbar]";

/**
 * Whether a key is for something inside the book `root`: a field, a player, a widget, or a box it
 * scrolls (the arrows its width, Home and End its height). `path` is the event's own, so what
 * holds the book doesn't count, and a field in a web component does. A path that misses the book
 * comes from a portal (a dialog a page opens elsewhere): never the book's.
 */
const isOwnKey = (path: EventTarget[], root: Element, key: string): boolean => {
  const axis = key.startsWith("Arrow") ? "Width" : "Height";
  for (const el of path as Element[]) {
    if (el === root) return false;
    if (el.matches?.(OWN_KEYS) || scrolls(el, axis)) return true;
  }
  return true;
};

/**
 * A face of paper: an outer box (the flap's shadow) and the paper (clipped, laid over). While
 * a corner only peeks, the page under the mouse stays readable and usable.
 */
function Face(props: {
  face: MountedFace;
  content: ReactNode;
  peek: boolean;
  inert: boolean;
}): ReactElement {
  const { face, content, peek, inert } = props;
  const turning = face.place === "front" || face.place === "flap";
  const hidden = face.place === "flap" || (face.place === "front" && !peek);
  return (
    <div
      className="sb-face"
      data-place={face.place}
      data-side={face.side}
      data-blank={face.face.kind === "blank" ? "" : undefined}
      aria-hidden={hidden || undefined}
      inert={inert}
    >
      <div className="sb-paper">
        {content}
        {turning && <div className="sb-strip" />}
        {face.place === "flap" && <div className="sb-strip" />}
      </div>
    </div>
  );
}

/**
 * A sketchbook: paper pages that fold from the corner you pull, between two boards that swing
 * on their hinge. Pull any corner (or tap, swipe, use ← → Home End on the focused book); the
 * project adds its own buttons with the `ref` handle.
 */
export function Sketchbook(props: SketchbookProps): ReactElement {
  const {
    pages,
    cover,
    insideCover,
    insideBackCover,
    backCover,
    defaultPage = "front",
    layout: layoutOption = "auto",
    singleBelow = 720,
    fit = "width",
    pageRatio = 0.71,
    maxPageWidth = 520,
    maxHeight = "viewport",
    labels,
    onChange,
    className,
    style,
    ref,
  } = props;
  const reduced = useReducedMotion(props.reduceMotion);
  const settingsKey = JSON.stringify(props.settings ?? {});
  const settings = useMemo(() => withDefaults(JSON.parse(settingsKey)), [settingsKey]);

  const rootRef = useRef<HTMLDivElement>(null);
  const bookRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<Size>({ width: 0, height: 0 });
  // The window's height for the viewport cap (none on the server, read before the first paint).
  const [viewportHeight, setViewportHeight] = useState(Infinity);
  const fitted = fitBook(box, {
    layout: layoutOption,
    singleBelow,
    fit,
    pageRatio,
    maxPageWidth,
    maxHeight:
      maxHeight === "none" ? Infinity : maxHeight === "viewport" ? viewportHeight : maxHeight,
    edges: settings,
  });
  const { page } = fitted;
  const measured = page.width > 0;
  const book = useMemo(
    () => createBook({ pageCount: pages.length, layout: fitted.layout }),
    [pages.length, fitted.layout],
  );
  const spineX = book.layout === "single" ? 0 : page.width;

  const [last, setView] = useState<View>(() => ({
    id: 0,
    book,
    at: startAt(book, defaultPage),
    move: null,
  }));
  let view = last;
  // A new layout or page count: the place is kept and the move dropped before anything is drawn.
  // Drawn with the old book's place or turn, it could crash, or leave a page behind.
  if (last.book !== book) {
    view = { id: last.id, book, at: keepPosition(last.book, last.at, book), move: null };
    setView(view);
  }
  const [status, setStatus] = useState("");

  // The latest values, for the player, the gestures and the handle (written after each commit).
  const live = useRef({ book, settings, reduced, page, spineX, at: view.at, onChange, labels });
  useLayoutEffect(() => {
    Object.assign(live.current, { book, settings, reduced, page, spineX, onChange, labels });
  });

  // ---- measuring ----

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    // Layout sizes, not transformed ones (a dialog scaling in), inside the padding.
    let measures: Measures = { last: null, lastAt: 0, before: null, beforeAt: 0 };
    const read = () => {
      const css = getComputedStyle(root);
      const width = root.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
      const height = root.clientHeight - parseFloat(css.paddingTop) - parseFloat(css.paddingBottom);
      // Hidden (display: none): keep the last size rather than collapse the book.
      if (width > 0) {
        const now = performance.now();
        const next = steadyBox(measures, { width, height }, now);
        measures = {
          last: { width, height },
          lastAt: now,
          before: measures.last,
          beforeAt: measures.lastAt,
        };
        setBox((b) => (b.width === next.width && b.height === next.height ? b : next));
      }
      // The layout viewport's height: steady while a phone's address bar hides on scroll.
      setViewportHeight(document.documentElement.clientHeight);
    };
    read();
    // (A test's DOM may have none: jsdom.)
    const observer = window.ResizeObserver && new ResizeObserver(read);
    observer?.observe(root);
    window.addEventListener("resize", read);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", read);
    };
  }, []);

  // ---- the stage the player draws on ----

  const commits = useRef<{ id: number; resolve: () => void }[]>([]);
  const ready = useRef<{ promise: Promise<void>; resolve: () => void } | null>(null);
  if (!ready.current) {
    let resolve = () => {};
    const promise = new Promise<void>((r) => (resolve = r));
    ready.current = { promise, resolve };
  }

  /** Moves focus out of a face or a board side about to go inert, onto the book itself. */
  const keepFocus = useCallback(() => {
    const root = rootRef.current;
    // Its own document or shadow root: from outside a shadow root, only the host has the focus.
    const focused = (root?.getRootNode() as Document | undefined)?.activeElement;
    if (root && focused && focused !== root && root.contains(focused)) {
      root.focus({ preventScroll: true });
    }
  }, []);

  const show = useCallback(
    (at: number, move: View["move"]): Promise<void> =>
      new Promise((resolve) => {
        const { book } = live.current; // the one on screen, whatever a transition prepares
        setView((v) => {
          const next = { id: v.id + 1, book, at, move };
          commits.current.push({ id: next.id, resolve });
          return next;
        });
      }),
    [],
  );

  // The elements drawn on since the last commit, cleared by the next one: never the content's.
  const drawn = useRef(new Set<HTMLElement>());

  const unfade = useCallback(() => {
    for (const el of [bookRef.current, rootRef.current]) el?.removeAttribute("data-fading");
  }, []);

  const stage = useMemo<Stage>(() => {
    // The book's own elements are found by their place in it, never searched for by class: the
    // pages' and covers' content may use the same names (another book does).
    const el = (path: string) =>
      bookRef.current?.querySelector<HTMLElement>(`:scope > ${path}`) ?? null;
    /**
     * A part's children of one class. The last ones are the book's shading: a page's content comes
     * before it and may use the class too. Other elements a project's code adds are left alone.
     */
    const named = (parent: HTMLElement, name: string) =>
      [...(parent.children as HTMLCollectionOf<HTMLElement>)].filter((c) =>
        c.classList.contains(name),
      );
    const draw = (target: HTMLElement) => {
      drawn.current.add(target);
      return target.style;
    };
    const setStrip = (strip: HTMLElement | undefined, style: StripStyle | null) => {
      if (!strip) return;
      if (style) Object.assign(draw(strip), style);
      else draw(strip).width = "0";
    };
    /**
     * The focus ring's footprint in a move: the book's, but on one page the boards'
     * alone (page 1 lies outside the frame on the inside front board). `t`: a swing's angle in
     * degrees, or a slide's progress (0…1).
     */
    const ringGround = (move: BoardMove | SlideMove, t: number, at: number): SwingGround => {
      const { book, page, settings } = live.current;
      const sq = boardSquare(page, settings).x;
      const single = book.layout === "single";
      if (move.type === "slide") {
        return mixGround(
          ringAt(book, at, page.width, sq),
          ringAt(book, move.to, page.width, sq),
          t,
        );
      }
      if (!single) return boardGround(move.board, t, page.width, sq, book.layout);
      // One page: the board's reach either side of the spine, no page beside it.
      const left = boardGround("front", t, page.width, sq, book.layout);
      const right = boardGround("back", t, page.width, sq, book.layout);
      return { ...left, groundRight: right.groundRight, squareRight: right.squareRight };
    };
    return {
      ready: () => ready.current!.promise,
      size: () => ({ page: live.current.page, spineX: live.current.spineX }),
      begin: (move, options) => {
        const peek = options?.peek ?? false;
        if (!peek) keepFocus(); // a peek leaves the pages as they are
        // The ring's first frame of a swing or a slide: where the book's box starts.
        const bookEl = bookRef.current;
        if (bookEl && move.type !== "turn") {
          const start = move.type === "board" ? boardAngle(move.board, move.open, 0) : 0;
          setRing(bookEl, ringGround(move, start, live.current.at));
        }
        return show(
          live.current.at,
          move.type === "turn" ? { type: "turn", turn: move, peek } : move,
        );
      },
      turn: (move: TurnMove, corner: Point, which: Corner) => {
        const front = el('.sb-pages > [data-place="front"] > .sb-paper');
        const flapBox = el('.sb-pages > [data-place="flap"]');
        const flap = flapBox?.firstElementChild as HTMLElement | null | undefined;
        const castBox = el(".sb-pages > .sb-castbox");
        if (!front || !flap || !flapBox || !castBox) return; // not mounted yet
        const { page: size, spineX: spine } = live.current;
        const s = turnStyle(fold(corner, which, size), move.dir, size, spine);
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
        if (live.current.book.layout === "single" && move.under.kind !== "board") {
          draw(flapBox).opacity = singleFlapOpacity(fold(corner, which, size), size).toFixed(3);
        }
        const [shade, edge] = named(flap, "sb-strip").slice(-2);
        setStrip(shade, s.flap.shade);
        setStrip(edge, s.flap.edge);
      },
      board: (move: BoardMove, degrees: number, shiftPx: number) => {
        const board = el(`.sb-board--${move.board}`);
        const bookEl = bookRef.current;
        if (!board || !bookEl) return;
        const s = boardStyle(degrees);
        draw(board).transform = s.transform;
        for (const side of named(board, "sb-side")) {
          const tint = named(side, "sb-tint").pop();
          if (tint) draw(tint).opacity = s.tint;
        }
        const castLeft = el(".sb-cast--left");
        const castRight = el(".sb-cast--right");
        if (castLeft) draw(castLeft).opacity = s.castLeft;
        if (castRight) draw(castRight).opacity = s.castRight;
        const place = placeStyle(
          shiftPx / Math.max(1, live.current.page.width),
          live.current.page.width,
        );
        bookEl.style.transform = place.transform;
        setRing(bookEl, ringGround(move, degrees, live.current.at));
      },
      slide: (move: SlideMove, shiftPx: number, e: number) => {
        const bookEl = bookRef.current;
        if (!bookEl) return;
        const { page } = live.current;
        bookEl.style.transform = placeStyle(
          shiftPx / Math.max(1, page.width),
          page.width,
        ).transform;
        setRing(bookEl, ringGround(move, e, live.current.at));
        // The inside of the front board fades with the slide, leaving or coming back.
        const o = slideCoverOpacity(e, move.to !== 1).toFixed(3);
        const board = el(".sb-board--front");
        if (board) for (const side of named(board, "sb-side")) draw(side).opacity = o;
      },
      fade: (out, to) => {
        if (out) keepFocus();
        const bookEl = bookRef.current;
        if (!bookEl) return;
        // The boards and edges fade too only if the book's outline changes.
        const { book, at } = live.current;
        const outline =
          closedSide(book, at) !== closedSide(book, to) ||
          bookShift(book, at) !== bookShift(book, to);
        // The root fades: the whole book fades as one layer (see style.css).
        const root = rootRef.current;
        if (out) {
          bookEl.setAttribute("data-fading", outline ? "outline" : "");
          root?.setAttribute("data-fading", "");
        } else {
          // Style the landing first, transitions off, so the book doesn't glide to its new place.
          void getComputedStyle(bookEl).transform;
          unfade();
        }
      },
      land: (at) => {
        // A peek lying back down took nothing away: focus on its page stays there.
        if (!bookRef.current?.hasAttribute("data-peek")) keepFocus();
        return show(at, null);
      },
    };
  }, [keepFocus, show, unfade]);

  // After each change: clear what the last move drew inline (CSS places everything at rest
  // and at a move's start), then tell whoever waits that it's on screen.
  useLayoutEffect(() => {
    live.current.at = view.at;
    const bookEl = bookRef.current;
    if (bookEl) {
      bookEl.style.transform = "";
      // The ring's per-frame edges go when the move lands (a move's start keeps its first ones).
      if (!view.move) {
        bookEl.style.removeProperty("--sb-ring-l");
        bookEl.style.removeProperty("--sb-ring-r");
      }
    }
    drawn.current.forEach((el) => el.removeAttribute("style"));
    drawn.current.clear();
    const due = commits.current.filter((c) => c.id <= view.id);
    commits.current = commits.current.filter((c) => c.id > view.id);
    due.forEach((c) => c.resolve());
  }, [view]);

  // ---- the player ----

  const playerRef = useRef<Player | null>(null);
  /** The last place told to the project, and what it showed (null: none yet). */
  const told = useRef<{ at: number; state: SketchbookState } | null>(null);
  /** Tells the project where the book is; `announce` reads it out too (after a move only). */
  const settle = useCallback((at: number, announce: boolean) => {
    const { book: b, labels: l, onChange: notify } = live.current;
    const state = stateOf(b, at);
    const was = told.current?.state;
    told.current = { at, state };
    try {
      // Not read out: emptied, so it never keeps an old place. But pages added after the one shown
      // (by an `onChange`, say) leave it: just written, and emptied now, it would never be read out.
      if (announce || !was || was.total >= state.total || placeOf(was) !== placeOf(state)) {
        setStatus(announce ? (l?.status ?? defaultStatus)(state) : "");
      }
    } finally {
      notify?.(state); // the book has moved, even if the project's status threw
    }
  }, []);

  // ---- calls ----

  const call = useCallback(
    (plan: (b: Book, at: number, reduced: boolean) => readonly Move[]): Promise<boolean> => {
      const player = playerRef.current;
      if (!player) return Promise.resolve(false);
      return player.run((at) => plan(live.current.book, at, live.current.reduced));
    },
    [],
  );
  const step = useCallback(
    (dir: Direction) => call((b, at, c) => planStep(b, at, dir, { reduceMotion: c })),
    [call],
  );

  // Before the player below: shown again by an Activity, the book may call `onChange`, which may
  // use the handle.
  useImperativeHandle(
    ref,
    (): SketchbookHandle => ({
      next: () => step(1),
      prev: () => step(-1),
      goToPage: (index) => {
        try {
          positionOfPage(live.current.book, index); // a page it doesn't have: a RangeError
        } catch (error) {
          return Promise.reject(error);
        }
        return call((now, at, c) =>
          now.pageCount
            ? planGoTo(now, at, positionOfPage(now, Math.min(index, now.pageCount - 1)), {
                reduceMotion: c,
              })
            : [],
        );
      },
      open: () => call(openAt(false)),
      close: () => call((b, at, c) => planGoTo(b, at, 0, { reduceMotion: c })),
      get state() {
        return stateOf(live.current.book, playerRef.current?.at ?? live.current.at);
      },
    }),
    [call, step],
  );

  // ---- the player's life ----

  const wake = useCallback(() => {
    if (playerRef.current) return;
    // Back from an Activity that put the book away mid-move: it lies at rest.
    unfade();
    void show(live.current.at, null);
    playerRef.current = createPlayer(
      {
        stage,
        book: () => live.current.book,
        settings: () => live.current.settings,
        onSettle: (at) => settle(at, true),
      },
      live.current.at,
    );
    // A far move was cut after its fade: the project hasn't heard of the place it reached.
    if (told.current && told.current.at !== live.current.at) settle(live.current.at, false);
  }, [stage, settle, show, unfade]);
  // In a layout effect, so a parent's own layout effect can already call the handle.
  useLayoutEffect(wake, [wake]);

  /** Focus lost with what held it (a face gone, the book hidden for a while) comes to the book. */
  const focusInside = useRef(false);
  const regainFocus = useCallback(() => {
    // (Its own document's focus: a portal may put the book in a frame.)
    const root = rootRef.current;
    if (focusInside.current && root?.ownerDocument.activeElement?.matches("body")) {
      root.focus({ preventScroll: true });
    }
  }, []);
  // Runs again when a Suspense or an Activity shows the book again.
  useLayoutEffect(regainFocus, [regainFocus]);

  // Laid out the first time: ready for calls, and the first state for the project.
  useLayoutEffect(() => {
    if (!measured) return;
    ready.current!.resolve();
  }, [measured]);
  useEffect(() => {
    if (!measured || told.current) return;
    settle(live.current.at, false);
  }, [measured, settle]);

  // A new layout (the box crossed `singleBelow`) or page count: stop, keep the place. The
  // first measure only places the book: a call made before it still plays.
  const shownBook = useRef(book);
  useLayoutEffect(() => {
    if (shownBook.current === book) return;
    shownBook.current = book;
    const player = playerRef.current;
    const first = !told.current;
    if (!first) player?.cancel();
    unfade();
    player?.place(view.at);
    void show(view.at, null);
    if (!first) settle(view.at, false);
    regainFocus();
  }, [book, regainFocus, settle, show, unfade, view.at]);

  // Motion turned off while a corner peeks: it lies down now, not once the mouse leaves.
  useEffect(() => {
    if (reduced) playerRef.current?.endPeek();
  }, [reduced]);

  // ---- the hand and the keyboard ----

  useEffect(() => {
    const el = bookRef.current;
    if (!el) return;
    wake(); // the cleanup below may have run alone (a hot update)
    const detach = attachGestures(el, {
      player: () => playerRef.current,
      stage,
      book: () => live.current.book,
      settings: () => live.current.settings,
      reduced: () => live.current.reduced,
      step: (dir) => void step(dir),
    });
    // Unmounted, or put away by an Activity (Suspense runs no cleanup here): the move stops.
    return () => {
      detach();
      playerRef.current?.cancel();
      playerRef.current = null;
    };
  }, [stage, step, wake]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const moves: Record<string, () => Promise<boolean>> = {
      ArrowRight: () => step(1),
      ArrowLeft: () => step(-1),
      Home: () => call(openAt(false)),
      End: () => call(openAt(true)),
    };
    const run = moves[e.key];
    if (!run || isOwnKey(e.nativeEvent.composedPath(), e.currentTarget, e.key)) return;
    e.preventDefault();
    void run();
  };

  // ---- drawing ----

  const turn = view.move?.type === "turn" ? view.move.turn : null;
  const swing = view.move?.type === "board" ? view.move : null;
  const slide = view.move?.type === "slide" ? view.move : null;
  // A swinging board or a slide eases the page edges and the gutter to where it lands, alongside.
  const shownAt = swing?.to ?? slide?.to ?? view.at;
  const closed = closedSide(book, view.at);
  const shownClosed = closedSide(book, shownAt);
  const faces = mountedFaces(book, facesPosition(book, view.at, swing?.to ?? null), turn);
  const sides = boardSides(book, view.at);
  // One page at a time, the back board always shows (open, it lies under the pages, its edge
  // around them, as on two pages); the front board shows its inside only at position 1 (fading
  // in as the book slides to it, out as it slides away).
  const single = book.layout === "single";
  const frontInside = single && shownAt === 1;
  const ringRest = single
    ? ringInsets(ringAt(book, view.at, page.width, boardSquare(page, settings).x))
    : null;
  const shift = bookShift(book, view.at);
  const square = boardSquare(page, settings);
  // A glide (the book easing to a new place at rest: a resize, a layout or fit change, a stopped
  // swing) passes the frame like a swing: the root says so while it runs, so the frame's sideways
  // clip waits (style.css).
  const restX = shift * page.width;
  const glide = useRef(0);
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || !measured) return;
    const run = bookRef.current
      ?.getAnimations?.()
      .find((a) => (a as CSSTransition).transitionProperty === "transform");
    if (!run) return;
    const id = ++glide.current;
    root.setAttribute("data-gliding", "");
    const done = () => {
      if (glide.current === id) root.removeAttribute("data-gliding");
    };
    run.finished.then(done, done);
  }, [restX, view, measured]);
  const peek = view.move?.type === "turn" && view.move.peek;
  // A turning page has left its side already, from the moment its corner lifts (a peek too).
  const edges = turn ? edgesInTurn(book, view.at, turn) : pageEdges(book, shownAt);
  // A move makes everything inert; a peek leaves the pages as they are.
  const moving = view.move !== null && !peek;
  // An edge stands for the leaves under the page showing, one line each.
  const edge = (share: number) => {
    const e = edgeLeaves(book, share, shownClosed !== null);
    return edgeStyle(e.share, page.width, settings, e.leaves);
  };
  const left = edge(edges.left);
  const right = edge(book.layout === "single" && shownClosed === "back" ? 0 : edges.right);

  const content = (f: MountedFace): ReactNode =>
    f.face.kind === "page" ? pages[f.face.index] : null;
  const boardState = (board: Board): "open" | "closed" => (closed === board ? "closed" : "open");

  return (
    <div
      ref={rootRef}
      className={className ? `sb ${className}` : "sb"}
      style={
        {
          ...style,
          "--sb-pw": `${page.width}px`,
          "--sb-ph": `${page.height}px`,
          "--sb-pages": book.layout === "single" ? 1 : 2,
          "--sb-fade": `${settings.fadeMs}ms`,
        } as CSSProperties
      }
      data-ready={measured ? "" : undefined}
      data-reduce-motion={reduced ? "" : undefined}
      data-fit={fit}
      data-layout={book.layout}
      data-swinging={swing?.board}
      role="group"
      aria-roledescription={labels?.roledescription ?? "book"}
      aria-label={
        props["aria-labelledby"] ? undefined : (props["aria-label"] ?? labels?.book ?? "Book")
      }
      aria-labelledby={props["aria-labelledby"]}
      aria-keyshortcuts={KEYS}
      tabIndex={0}
      onKeyDown={onKeyDown}
      onFocus={() => (focusInside.current = true)}
      onBlur={(e) => {
        // Focus left for somewhere else (not lost with a face that went away).
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) {
          focusInside.current = false;
        }
      }}
    >
      <div
        ref={bookRef}
        className="sb-book"
        data-layout={book.layout}
        data-front={boardState("front")}
        data-back={boardState("back")}
        data-closed={shownClosed ? "" : undefined}
        data-swinging={swing?.board}
        data-front-inside={frontInside ? "" : undefined}
        data-back-inside={sides.backInside ? "" : undefined}
        data-sliding={slide ? "" : undefined}
        data-turning={turn ? "" : undefined}
        data-peek={peek ? "" : undefined}
        style={
          {
            "--sb-shift": `${shift * page.width}px`,
            "--sb-rl": ringRest?.[0],
            "--sb-rr": ringRest?.[1],
            "--sb-square": `${square.x}px`,
            "--sb-square-y": `${square.y}px`,
          } as CSSProperties
        }
      >
        <div
          className="sb-edge sb-edge--left"
          style={
            {
              "--sb-thick": left.thick,
              "--sb-leaf": left.leaf,
              "--sb-edge-o": left.opacity,
            } as CSSProperties
          }
        />
        <div
          className="sb-edge sb-edge--right"
          style={
            {
              "--sb-thick": right.thick,
              "--sb-leaf": right.leaf,
              "--sb-edge-o": right.opacity,
            } as CSSProperties
          }
        />
        {/* In reading order (the front's inside left of the pages, the back's inside right of
            them); z-index stacks them. */}
        <div className="sb-board sb-board--front">
          <div className="sb-side sb-side--outside" inert={moving || !sides.frontOutside}>
            {cover}
            <i className="sb-tint" />
          </div>
          <div className="sb-side sb-side--inside" inert={moving || !sides.frontInside}>
            {insideCover}
            <i className="sb-tint" />
          </div>
        </div>
        {/* One page, on a board's inside: the page beside it lies outside the frame, out of reach. */}
        <div
          className="sb-pages"
          inert={
            moving || closed !== null || (single && (view.at === 1 || view.at === book.lastOpen))
          }
        >
          {faces.map((f) => (
            <Face
              key={f.key}
              face={f}
              content={content(f)}
              peek={peek}
              // A peek's flap, and the page under the lifted one: out of the keyboard's reach.
              inert={peek && (f.place === "flap" || f.place === (turn!.dir > 0 ? "right" : "left"))}
            />
          ))}
          <div className="sb-crease" />
          <div className="sb-castbox" aria-hidden>
            <div className="sb-strip" />
            <div className="sb-strip" />
          </div>
        </div>
        <div className="sb-cast sb-cast--right" />
        <div className="sb-cast sb-cast--left" />
        <div className="sb-board sb-board--back">
          <div className="sb-side sb-side--inside" inert={moving || !sides.backInside}>
            {insideBackCover}
            <i className="sb-tint" />
          </div>
          <div className="sb-side sb-side--outside" inert={moving || !sides.backOutside}>
            {backCover}
            <i className="sb-tint" />
          </div>
        </div>
      </div>
      <p className="sb-status" aria-live="polite">
        {status}
      </p>
    </div>
  );
}
