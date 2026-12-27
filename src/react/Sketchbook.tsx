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
import { createBook } from "../core/book";
import { withDefaults } from "../core/defaults";
import type { Board, Direction, Size } from "../core/types";
import type { MountedFace } from "../browser/faces";
import { fitBook, observeSize } from "../browser/fit";
import { attachGestures } from "../browser/gestures";
import { createPlayer, type Player } from "../browser/player";
import {
  createBrowserStage,
  defaultStatus,
  drawingOf,
  keepPosition,
  KEYS,
  navigation,
  startAt,
  stateOf,
  type View,
} from "../browser/stage";
import type { SketchbookHandle, SketchbookProps } from "./types";
import { useReducedMotion } from "./useReducedMotion";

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
    dir,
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
  const flip: Direction = dir === "rtl" ? -1 : 1;

  const [view, setView] = useState<View>(() => ({
    id: 0,
    at: startAt(book, defaultPage),
    move: null,
  }));
  const [status, setStatus] = useState("");

  // The latest values, for the player, the gestures and the handle (written after each commit).
  const live = useRef({
    book,
    settings,
    reduced,
    page,
    spineX,
    flip,
    at: view.at,
    onChange,
    labels,
  });
  useLayoutEffect(() => {
    Object.assign(live.current, { book, settings, reduced, page, spineX, flip, onChange, labels });
  });

  // ---- measuring ----

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    return observeSize(
      root,
      (next) => setBox((b) => (b.width === next.width && b.height === next.height ? b : next)),
      setViewportHeight,
    );
  }, []);

  // ---- the stage the player draws on ----

  const commits = useRef<(() => void)[]>([]);
  const committed = useRef(0);
  const [ready] = useState(() => {
    let resolve!: () => void;
    const promise = new Promise<void>((r) => {
      resolve = r;
    });
    return { promise, resolve };
  });
  const show = useCallback(
    (change: (v: View) => Omit<View, "id">): Promise<void> =>
      new Promise((resolve) => {
        commits.current.push(resolve);
        setView((v) => ({ ...change(v), id: v.id + 1 }));
      }),
    [],
  );
  const [stage] = useState(() =>
    createBrowserStage(
      () => live.current,
      () => bookRef.current,
      ready.promise,
      show,
    ),
  );
  // After each change: clear what the last move drew inline (CSS places everything at rest
  // and at a move's start), then tell whoever waits that it's on screen.
  useLayoutEffect(() => {
    live.current.at = view.at;
    stage.bind(!view.move);
    commits.current.splice(0, view.id - committed.current).forEach((resolve) => resolve());
    committed.current = view.id;
  }, [view, stage]);

  // ---- the player ----

  const playerRef = useRef<Player | null>(null);
  /** Tells the project where the book is; `announce` reads it out too (after a move only). */
  const settle = useCallback(
    (at: number, announce: boolean) => {
      const { book: b, labels: l, onChange: notify } = live.current;
      const state = stateOf(b, at);
      try {
        if (announce) setStatus((l?.status ?? defaultStatus)(state));
      } finally {
        notify?.(state); // the book has moved, even if the project's status threw
      }
    },
    [setStatus],
  );

  // In a layout effect, so a parent's own layout effect can already call the handle.
  useLayoutEffect(() => {
    const player = createPlayer(
      {
        stage,
        book: () => live.current.book,
        settings: () => live.current.settings,
        onSettle: (at) => settle(at, true),
      },
      live.current.at,
    );
    playerRef.current = player;
    return () => {
      player.cancel();
      playerRef.current = null;
    };
  }, [stage, settle]);

  // Laid out the first time: ready for calls, and the first state for the project.
  useLayoutEffect(() => {
    if (!measured) return;
    ready.resolve();
  }, [measured, ready]);
  const announced = useRef(false);
  useEffect(() => {
    if (!measured || announced.current) return;
    announced.current = true;
    settle(live.current.at, false);
  }, [measured, settle]);

  // A new layout (the box crossed `singleBelow`) or page count: stop, keep the place. The
  // first measure only places the book: a call made before it still plays.
  const shownBook = useRef(book);
  const sized = useRef(false);
  const focusInside = useRef(false);
  useLayoutEffect(() => {
    const before = shownBook.current;
    const first = !sized.current;
    sized.current = measured;
    if (before === book) return;
    shownBook.current = book;
    const player = playerRef.current;
    if (!first) player?.cancel();
    bookRef.current?.removeAttribute("data-fading");
    rootRef.current?.removeAttribute("data-fading");
    const at = keepPosition(before, player?.at ?? live.current.at, book);
    player?.place(at);
    live.current.at = at;
    void show(() => ({ at, move: null }));
    if (announced.current) settle(at, false);
    // A face holding focus may be gone: focus stays in the book.
    const root = rootRef.current;
    if (root && focusInside.current && !root.contains(document.activeElement)) {
      root.focus({ preventScroll: true });
    }
  }, [book, measured, show, settle]);

  // Motion turned off while a corner peeks: it lies back down.
  useEffect(() => {
    if (reduced) playerRef.current?.endPeek();
  }, [reduced]);

  // ---- calls ----

  const [{ moves, keyDown }] = useState(() =>
    navigation(
      () => playerRef.current,
      () => live.current.book,
      () => live.current.reduced,
      () => live.current.flip,
    ),
  );
  useImperativeHandle(
    ref,
    (): SketchbookHandle => ({
      ...moves,
      get state() {
        return stateOf(live.current.book, playerRef.current?.at ?? live.current.at);
      },
    }),
    [moves],
  );

  // ---- the hand and the keyboard ----

  useEffect(() => {
    const el = bookRef.current;
    if (!el) return;
    return attachGestures(el, {
      player: () => playerRef.current,
      stage,
      book: () => live.current.book,
      settings: () => live.current.settings,
      reduced: () => live.current.reduced,
      flip: () => live.current.flip,
      step: (dir) => void (dir === 1 ? moves.next() : moves.prev()),
    });
  }, [stage, moves]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => keyDown(e.nativeEvent, e.currentTarget);

  // ---- drawing ----

  const {
    swing,
    slide,
    shownClosed,
    closed,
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
    turn,
  } = drawingOf({ book, page, settings }, view);
  const restX = shift * page.width;
  useLayoutEffect(() => {
    // Not on a commit a corrected view replaces before paint (a new layout or page count): reading
    // styles there would let the book ease from it (the first measure).
    if (measured && live.current.at === view.at) stage.glide();
  }, [restX, view, measured, stage]);
  // A right-to-left book is drawn mirrored: what the project puts on it is mirrored back.
  const upright = (node: ReactNode): ReactNode =>
    flip < 0 ? <div className="sb-upright">{node}</div> : node;
  const content = (f: MountedFace): ReactNode =>
    f.face.kind === "page" ? upright(pages[f.face.index]) : null;
  const boardState = (board: Board): "open" | "closed" => (closed === board ? "closed" : "open");

  const side = (inside: boolean, reachable: boolean, children: ReactNode) => (
    <div
      className={inside ? "sb-side sb-side--inside" : "sb-side sb-side--outside"}
      inert={moving || !reachable}
    >
      {upright(children)}
      <i className="sb-tint" />
    </div>
  );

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
      dir={dir}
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
        data-sliding={slide ? "" : undefined}
        data-turning={turn ? "" : undefined}
        data-peek={peek ? "" : undefined}
        style={
          {
            "--sb-shift": `${restX}px`,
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
          {side(false, sides.frontOutside, cover)}
          {side(true, sides.frontInside, insideCover)}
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
          {side(true, sides.backInside, insideBackCover)}
          {side(false, sides.backOutside, backCover)}
        </div>
      </div>
      <p className="sb-status" aria-live="polite">
        {status}
      </p>
    </div>
  );
}
