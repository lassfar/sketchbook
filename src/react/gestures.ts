import { bookShift, closedSide, turnAt, type Book } from "../core/book";
import type { Settings } from "../core/defaults";
import { clampCorner, cornerRest, cornerTurned } from "../core/geometry";
import {
  follow,
  framePageX,
  grabCorner,
  grabOffset,
  grabStart,
  hasMoved,
  hoverCorner,
  peekTarget,
  releaseDuration,
  releaseOutcome,
  simpleGesture,
  smoothVelocity,
  swipeAmount,
  swipeCorner,
  swipeDirection,
  swipeRelease,
  touchIntent,
} from "../core/gesture";
import { cornerAt } from "../core/tween";
import type { Corner, Direction, Point, Size, Turn } from "../core/types";
import type { Lease, Player, Stage, TurnMove } from "./player";

/**
 * The hand on the book: a corner pulled and followed, released to turn or fall back; a touch
 * swiped up or down turning the page with the finger; a corner peeking under the mouse; taps
 * and short swipes elsewhere. Each drag holds the player, so nothing else plays meanwhile.
 */

export interface GestureContext {
  readonly player: () => Player | null;
  readonly stage: Stage;
  readonly book: () => Book;
  readonly settings: () => Readonly<Settings>;
  readonly reduced: () => boolean;
  /** A tap or a short swipe: one step (the component's `next` or `prev`). */
  readonly step: (dir: Direction) => void;
}

/** Presses on these stay theirs: a link, a button or any control on a page works as usual. */
const OWN_PRESS =
  "input,textarea,select,audio,video,[contenteditable],a,button,label,summary,[href],[role]," +
  "[tabindex],[draggable=true],[data-sb-no-drag]";

/** A speed older than this, in ms, is forgotten: the hand paused before letting go. */
const STILL_MS = 100;

/** The width, in px, given to a scrollbar that lies on the content: no browser tells it. */
const OVERLAY_BAR = 16;

type Press = {
  readonly id: number;
  readonly x0: number;
  readonly y0: number;
  readonly t0: number;
  /** The half of the book pressed. */
  readonly side: Direction;
};

type Drag = {
  readonly kind: "drag";
  readonly id: number;
  readonly lease: Lease;
  readonly move: TurnMove;
  readonly corner: Corner;
  readonly dir: Direction;
  readonly off: Point;
  readonly mounted: Promise<void>;
  /** Where the corner is. */
  p: Point;
  moved: boolean;
  lastX: number;
  lastT: number;
  velocity: number;
  readonly x0: number;
  readonly y0: number;
};

type Swipe = {
  readonly kind: "swipe";
  readonly id: number;
  readonly lease: Lease;
  readonly move: TurnMove;
  readonly dir: Direction;
  readonly y0: number;
  readonly mounted: Promise<void>;
  amount: number;
  lastY: number;
  lastT: number;
  velocity: number;
};

type Peek = {
  readonly lease: Lease;
  readonly move: TurnMove;
  readonly corner: Corner;
  readonly dir: Direction;
  /** The box that scrolls where it lifts, if any: the corner may cover its scrollbar. */
  readonly box: EventTarget | undefined;
  p: Point;
  /** Lying back down (the pointer left its corner). */
  leaving: boolean;
  /** Its hold went on to a drag or another corner's peek: it must not land or release. */
  taken: boolean;
};

/** Whether `el` has more to show along an axis, and lets the reader scroll it. */
export const scrolls = (el: Element, axis: "Width" | "Height"): boolean =>
  el[`scroll${axis}`] > el[`client${axis}`] &&
  /auto|scroll/.test(getComputedStyle(el)[axis === "Width" ? "overflowX" : "overflowY"]);

/** Attaches the gestures to the book element; returns the detach. */
export function attachGestures(el: HTMLElement, ctx: GestureContext): () => void {
  const { stage } = ctx;
  let press: (Press & { kind: "simple" | "pending" }) | null = null;
  let active: Drag | Swipe | null = null;
  let peek: Peek | null = null;

  const sizes = () => stage.size();
  const single = () => ctx.book().layout === "single";
  /** A point of the window in an element's own pixels: a parent may scale or zoom the book. */
  const local = (x: number, y: number, of = el): Point & { readonly scale: number } => {
    const r = of.getBoundingClientRect();
    const scale = r.width / of.offsetWidth || 1;
    return { x: (x - r.left) / scale, y: (y - r.top) / scale, scale };
  };
  const sideOf = (e: PointerEvent): Direction =>
    single() || local(e.clientX, e.clientY).x > sizes().spineX ? 1 : -1;
  /** A point in the coordinates of the page on `dir`'s side (x from the spine outward). */
  const pagePoint = (x: number, y: number, dir: Direction): Point => {
    const p = local(x, y);
    return { x: dir * (p.x - sizes().spineX), y: p.y };
  };
  const at = () => ctx.player()?.at ?? 0;
  /** The turn a drag or a swipe would play from here, as a move. */
  const turnMove = (turn: Turn | null): TurnMove | null =>
    turn ? { type: "turn", to: at() + (turn.reverse ? -1 : turn.dir), ...turn } : null;
  const dragging = (on: boolean) => el.toggleAttribute("data-dragging", on);
  const capture = (id: number) => {
    try {
      el.setPointerCapture(id);
    } catch {
      // A synthetic or already-released pointer can't be captured: the moves still arrive.
    }
  };

  /** The speed so far, or none after a pause: a twitch then isn't a flick. */
  const speed = (gesture: Drag | Swipe, e: PointerEvent) =>
    e.timeStamp - gesture.lastT > STILL_MS ? 0 : gesture.velocity;

  /** Plays the corner from where it is to `to` along a path, then lands. */
  const finish = async (
    lease: Lease,
    move: TurnMove,
    corner: Corner,
    from: Point,
    to: Point,
    ms: number,
    landAt: number,
    lift?: number,
  ) => {
    const done = await lease.animate(ms, (k) => {
      const page = sizes().page;
      stage.turn(move, cornerAt(k, from, to, { corner, size: page, lift }), corner);
    });
    if (done) await lease.land(landAt);
    lease.release();
  };

  /** Forgets a drag or a peek whose hold died with the player (a layout change, unmount). */
  const forgetDead = () => {
    if (peek && !peek.lease.live) peek = null;
    if (active && !active.lease.live) {
      active = null;
      dragging(false);
    }
  };

  // ---- the mouse's peek ----

  /** Lays a peeked corner back down: eased (the pointer left), or at once (a call arrived). */
  const endPeek = async (gently: boolean) => {
    const p = peek;
    if (!p || (gently && p.leaving)) return;
    p.lease.stop();
    if (gently && p.lease.live) {
      p.leaving = true;
      const page = sizes().page;
      const from = p.p;
      const rest = cornerRest(p.corner, page);
      await p.lease.animate(ctx.settings().peekOutMs, (k) => {
        p.p = cornerAt(k, from, rest, { corner: p.corner, size: page });
        stage.turn(p.move, p.p, p.corner);
      });
    }
    if (p.taken) return; // a drag or another corner's peek goes on with the hold
    if (peek === p) peek = null;
    await p.lease.land(at());
    p.lease.release();
  };

  const startPeek = (
    lease: Lease,
    move: TurnMove,
    corner: Corner,
    dir: Direction,
    box: EventTarget | undefined,
  ) => {
    if (!lease.live) return;
    const page = sizes().page;
    const p: Peek = {
      lease,
      move,
      corner,
      dir,
      box,
      p: cornerRest(corner, page),
      leaving: false,
      taken: false,
    };
    peek = p;
    void stage.begin(move, { peek: true }).then(() => {
      if (peek !== p || !lease.live) return;
      const target = peekTarget(corner, page, ctx.settings());
      const from = p.p;
      void lease.animate(ctx.settings().peekInMs, (k) => {
        p.p = cornerAt(k, from, target, { corner, size: page });
        stage.turn(move, p.p, corner);
      });
    });
  };

  /**
   * Whether the pointer is on a box's own scrollbar, below or on either side. One that lies on the
   * content takes no room: its place is kept for the mouse (on the left in RTL), as capturing the
   * pointer would stop the browser's own drag of it.
   */
  const onBar = (e: PointerEvent, t: EventTarget | null | undefined) => {
    if (!(t instanceof HTMLElement)) return false;
    const tall = scrolls(t, "Height");
    const wide = scrolls(t, "Width");
    if (!tall && !wide) return false;
    const css = getComputedStyle(t);
    const { x, y } = local(e.clientX, e.clientY, t);
    const over = e.pointerType === "mouse" && css.scrollbarWidth !== "none" ? OVERLAY_BAR : 0;
    // Inside the borders, then the content's box. A bar takes the room between them (1 px is rounding).
    const start = parseFloat(css.borderLeftWidth);
    const end = t.offsetWidth - parseFloat(css.borderRightWidth);
    const foot = t.offsetHeight - parseFloat(css.borderBottomWidth);
    const left = t.clientLeft;
    const right = left + t.clientWidth;
    const bottom = t.clientTop + t.clientHeight;
    const side = end - start - t.clientWidth > 1 ? 0 : over;
    const rtl = css.direction === "rtl";
    if (x < start || x >= end || y < t.clientTop || y >= foot) return false;
    return (
      (tall && (x < left + (rtl ? side : 0) || x >= right - (rtl ? 0 : side))) ||
      (wide && y >= bottom - (foot - bottom > 1 ? 0 : over))
    );
  };
  /** The same for what is under the pointer, or under the corner that a peek lifted over it. */
  const onScrollbar = (e: PointerEvent) => onBar(e, e.composedPath()[0]) || onBar(e, peek?.box);

  /**
   * The first element under the pointer that passes `test`, or the book. Looked for on the event's
   * path, so one in a web component counts, and what holds the book doesn't.
   */
  const under = (e: PointerEvent, test: (t: Element) => boolean) =>
    e.composedPath().find((t) => t === el || (t instanceof Element && test(t)));

  /** The box that scrolls under the pointer, if any. */
  const boxUnder = (e: PointerEvent) =>
    under(e, (t) => scrolls(t, "Height") || scrolls(t, "Width"));

  const hover = (e: PointerEvent) => {
    const book = ctx.book();
    const player = ctx.player();
    if (!player || ctx.reduced() || closedSide(book, player.at)) return;
    const dir = sideOf(e);
    const page = sizes().page;
    const corner = onScrollbar(e)
      ? null
      : hoverCorner(pagePoint(e.clientX, e.clientY, dir), page, ctx.settings());
    const move = corner ? turnMove(turnAt(book, player.at, single() ? 1 : dir)) : null;
    if (move && corner) {
      if (peek && !peek.leaving && peek.dir === dir && peek.corner === corner) return;
      if (peek) {
        // Another corner: the same hold, a new turn.
        const lease = peek.lease;
        peek.taken = true;
        lease.stop();
        startPeek(lease, move, corner, dir, boxUnder(e));
        return;
      }
      if (player.busy) return;
      const lease = player.hold(() => void endPeek(false));
      if (lease) startPeek(lease, move, corner, dir, boxUnder(e));
    } else if (peek && !peek.leaving) void endPeek(true);
  };

  // ---- drags ----

  const startDrag = (
    e: PointerEvent,
    from: Press,
    lease: Lease,
    move: TurnMove,
    corner: Corner,
  ) => {
    const page = sizes().page;
    const q = pagePoint(e.clientX, e.clientY, from.side);
    // Mounted again even from a peek of the same turn (no face remounts): now it's a move.
    const mounted = stage.begin(move);
    peek = null;
    const drag: Drag = {
      kind: "drag",
      id: from.id,
      lease,
      move,
      corner,
      dir: from.side,
      off: grabOffset(q, corner, page),
      mounted,
      p: grabStart(corner, page, ctx.settings()),
      moved: false,
      lastX: e.clientX,
      lastT: e.timeStamp,
      velocity: 0,
      x0: from.x0,
      y0: from.y0,
    };
    active = drag;
    dragging(true);
    void mounted.then(() => {
      if (active === drag) stage.turn(move, drag.p, corner);
    });
  };

  const moveDrag = (drag: Drag, e: PointerEvent) => {
    const page = sizes().page;
    const settings = ctx.settings();
    const q = pagePoint(e.clientX, e.clientY, drag.dir);
    if (hasMoved(e.clientX - drag.x0, e.clientY - drag.y0, settings)) drag.moved = true;
    drag.velocity = smoothVelocity(
      speed(drag, e),
      drag.dir * (e.clientX - drag.lastX),
      e.timeStamp - drag.lastT,
    );
    drag.lastX = e.clientX;
    drag.lastT = e.timeStamp;
    const target = clampCorner({ x: q.x + drag.off.x, y: q.y + drag.off.y }, drag.corner, page);
    drag.p = follow(drag.p, target, settings.weight);
    stage.turn(drag.move, drag.p, drag.corner);
  };

  /** A drag let go: it turns or falls back. Cancelled (a pinch, a lost pointer), it falls back. */
  const releaseDrag = async (drag: Drag, cancelled: boolean) => {
    await drag.mounted;
    const page = sizes().page;
    const settings = ctx.settings();
    const { lease, move, corner } = drag;
    const turned = cornerTurned(corner, page);
    const rest = cornerRest(corner, page);
    if (cancelled) return finish(lease, move, corner, drag.p, rest, settings.fallBackMs, at());
    if (!drag.moved) {
      const lift = settings.turnLift * page.height;
      return finish(lease, move, corner, drag.p, turned, settings.turnMs, move.to, lift);
    }
    const outcome = releaseOutcome(
      { corner: drag.p, velocity: drag.velocity, moved: true },
      page,
      settings,
    );
    if (outcome === "turn") {
      return finish(
        lease,
        move,
        corner,
        drag.p,
        turned,
        releaseDuration(drag.p.x, page, settings),
        move.to,
      );
    }
    return finish(lease, move, corner, drag.p, rest, settings.fallBackMs, at());
  };

  // ---- swipes up and down (touch, pen) ----

  /** The ends of a swiped turn: from rest to turned, or back again for the page returning. */
  const swipeEnds = (move: TurnMove, page: Size) => {
    const rest = cornerRest("bottom", page);
    const turned = cornerTurned("bottom", page);
    return move.reverse ? { from: turned, to: rest } : { from: rest, to: turned };
  };

  const swipePoint = (swipe: Swipe) => {
    const page = sizes().page;
    const { from, to } = swipeEnds(swipe.move, page);
    const lift = ctx.settings().turnLift * page.height;
    return swipeCorner(swipe.amount, from, to, { corner: "bottom", size: page, lift });
  };

  const startSwipe = (
    e: PointerEvent,
    from: Press,
    lease: Lease,
    move: TurnMove,
    dir: Direction,
  ) => {
    const swipe: Swipe = {
      kind: "swipe",
      id: from.id,
      lease,
      move,
      dir,
      y0: from.y0,
      mounted: stage.begin(move),
      amount: 0,
      lastY: e.clientY,
      lastT: e.timeStamp,
      velocity: 0,
    };
    active = swipe;
    dragging(true);
    void swipe.mounted.then(() => {
      if (active === swipe) stage.turn(move, swipePoint(swipe), "bottom");
    });
  };

  const moveSwipe = (swipe: Swipe, e: PointerEvent) => {
    const settings = ctx.settings();
    const dy = (e.clientY - swipe.y0) / local(0, 0).scale;
    swipe.amount = swipeAmount(dy, swipe.dir, sizes().page, settings);
    swipe.velocity = smoothVelocity(
      speed(swipe, e),
      -swipe.dir * (e.clientY - swipe.lastY),
      e.timeStamp - swipe.lastT,
    );
    swipe.lastY = e.clientY;
    swipe.lastT = e.timeStamp;
    stage.turn(swipe.move, swipePoint(swipe), "bottom");
  };

  const releaseSwipe = async (swipe: Swipe, cancelled: boolean) => {
    await swipe.mounted;
    const settings = ctx.settings();
    const { lease, move } = swipe;
    const goes = !cancelled && swipeRelease(swipe, settings) === "turn";
    const start = swipe.amount;
    const ms = goes
      ? settings.releaseMinMs + settings.releaseSpanMs * (1 - start)
      : settings.fallBackMs;
    const done = await lease.animate(ms, (k) => {
      const e = 1 - Math.pow(1 - k, 3); // eased out, as a release
      swipe.amount = start + ((goes ? 1 : 0) - start) * e;
      stage.turn(move, swipePoint(swipe), "bottom");
    });
    if (done) await lease.land(goes ? move.to : at());
    lease.release();
  };

  // ---- the pointer ----

  /** A press on a page's own control, or on its scrollbar. */
  const ownPress = (e: PointerEvent) =>
    under(e, (t) => t.matches(OWN_PRESS)) !== el || onScrollbar(e);

  /** The lease for a new drag: the peek's (taken over), or a fresh hold. */
  const take = (): Lease | null => {
    if (peek) {
      peek.taken = true;
      peek.lease.stop();
      return peek.lease;
    }
    return ctx.player()?.hold() ?? null;
  };

  const down = (e: PointerEvent) => {
    forgetDead();
    // Ctrl+click opens the context menu on a Mac, which swallows the release.
    if (!e.isPrimary || e.button !== 0 || e.ctrlKey || active || press || ownPress(e)) return;
    const player = ctx.player();
    if (!player || (player.busy && !peek)) return;
    const book = ctx.book();
    const from = {
      id: e.pointerId,
      x0: e.clientX,
      y0: e.clientY,
      t0: e.timeStamp,
      side: sideOf(e),
    };
    capture(e.pointerId);
    if (ctx.reduced() || closedSide(book, player.at)) {
      press = { ...from, kind: "simple" };
      return;
    }
    if (e.pointerType !== "mouse") {
      press = { ...from, kind: "pending" };
      return;
    }
    const corner = grabCorner(pagePoint(from.x0, from.y0, from.side), sizes().page, ctx.settings());
    const move = corner ? turnMove(turnAt(book, player.at, single() ? 1 : from.side)) : null;
    if (!corner || !move) {
      press = { ...from, kind: "simple" };
      return;
    }
    const same = peek && peek.dir === from.side && peek.corner === corner;
    const lease = take();
    if (!lease) return;
    if (same && peek) startDrag(e, from, lease, peek.move, corner);
    else startDrag(e, from, lease, move, corner);
  };

  const decide = (e: PointerEvent, p: Press) => {
    const intent = touchIntent(e.clientX - p.x0, e.clientY - p.y0, ctx.settings());
    if (intent === "wait") return;
    const player = ctx.player();
    const book = ctx.book();
    press = { ...p, kind: "simple" }; // unless a drag or a swipe starts below
    if (!player || player.busy) return;
    if (intent === "drag") {
      const corner = grabCorner(pagePoint(p.x0, p.y0, p.side), sizes().page, ctx.settings());
      const move = corner ? turnMove(turnAt(book, player.at, single() ? 1 : p.side)) : null;
      if (!corner || !move) return;
      const lease = player.hold();
      if (!lease) return;
      press = null;
      startDrag(e, p, lease, move, corner);
      moveDrag(active as Drag, e);
      return;
    }
    const dir = swipeDirection(e.clientY - p.y0);
    const move = turnMove(turnAt(book, player.at, dir));
    if (!move) return; // a closed book or an end: the release steps (a board swings)
    const lease = player.hold();
    if (!lease) return;
    press = null;
    startSwipe(e, p, lease, move, dir);
    moveSwipe(active as Swipe, e);
  };

  /** Ends the drag or swipe as a fall back. */
  const abort = () => {
    const gesture = active;
    if (!gesture) return;
    active = null;
    dragging(false);
    void (gesture.kind === "drag" ? releaseDrag(gesture, true) : releaseSwipe(gesture, true));
  };

  const move = (e: PointerEvent) => {
    forgetDead();
    // A mouse drag whose release never arrived (a menu took it): it falls back.
    if (active && e.pointerType === "mouse" && e.buttons === 0) return abort();
    if (active && e.pointerId === active.id) {
      if (active.kind === "drag") moveDrag(active, e);
      else moveSwipe(active, e);
      return;
    }
    if (press?.kind === "pending" && e.pointerId === press.id) return decide(e, press);
    if (!active && !press && e.pointerType === "mouse" && e.buttons === 0) hover(e);
  };

  const up = (e: PointerEvent) => {
    if (active && e.pointerId === active.id) {
      const gesture = active;
      active = null;
      dragging(false);
      const cancelled = e.type === "pointercancel";
      gesture.velocity = speed(gesture, e);
      // Let go elsewhere with no move on the way, as a scrollbar's drag ends: not a press.
      if (
        gesture.kind === "drag" &&
        hasMoved(e.clientX - gesture.x0, e.clientY - gesture.y0, ctx.settings())
      )
        gesture.moved = true;
      void (gesture.kind === "drag"
        ? releaseDrag(gesture, cancelled)
        : releaseSwipe(gesture, cancelled));
      return;
    }
    if (!press || e.pointerId !== press.id) return;
    const p = press;
    press = null;
    if (e.type === "pointercancel") return;
    const player = ctx.player();
    if (!player) return;
    const dir = simpleGesture(
      {
        dx: e.clientX - p.x0,
        dy: e.clientY - p.y0,
        dt: e.timeStamp - p.t0,
        side: p.side,
        x: framePageX(local(e.clientX, 0).x, bookShift(ctx.book(), player.at), sizes().page.width),
        closed: closedSide(ctx.book(), player.at),
        layout: ctx.book().layout,
      },
      sizes().page,
      ctx.settings(),
    );
    if (dir) ctx.step(dir);
  };

  const leave = (e: PointerEvent) => {
    if (e.pointerType === "mouse" && peek && !active) void endPeek(true);
  };
  /** The browser's own drag of a picture (or of selected text) would take the pointer away. */
  const native = (e: Event) => {
    if (press || active) e.preventDefault();
  };
  const lost = (e: PointerEvent) => {
    if (active && e.pointerId === active.id) abort();
  };

  el.addEventListener("pointerdown", down);
  el.addEventListener("pointermove", move);
  el.addEventListener("pointerup", up);
  el.addEventListener("pointercancel", up);
  el.addEventListener("pointerleave", leave);
  el.addEventListener("lostpointercapture", lost);
  el.addEventListener("contextmenu", abort);
  el.addEventListener("dragstart", native);
  return () => {
    el.removeEventListener("lostpointercapture", lost);
    el.removeEventListener("contextmenu", abort);
    el.removeEventListener("dragstart", native);
    el.removeEventListener("pointerdown", down);
    el.removeEventListener("pointermove", move);
    el.removeEventListener("pointerup", up);
    el.removeEventListener("pointercancel", up);
    el.removeEventListener("pointerleave", leave);
    dragging(false);
    active?.lease.release();
    peek?.lease.release();
    active = null;
    peek = null;
    press = null;
  };
}
