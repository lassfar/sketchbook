import { bookShift, moveDuration, type Book } from "../../core/src/book";
import type { Settings } from "../../core/src/defaults";
import { boardAngle, cornerRest, cornerTurned } from "../../core/src/geometry";
import {
  browserClock,
  cornerAt,
  easeInOut,
  tween,
  type Clock,
  type Tween,
} from "../../core/src/tween";
import type { Corner, Move, Point, Size } from "../../core/src/types";

/**
 * Plays the core's moves on the page, one call at a time. Framework-free: it draws through a
 * small `Stage` (the component's), so the rules (the queue, cancelling, holding the book for
 * a drag) are tested in Node with a fake clock.
 */

export type BoardMove = Extract<Move, { type: "board" }>;
export type TurnMove = Extract<Move, { type: "turn" }>;
export type SlideMove = Extract<Move, { type: "slide" }>;

/** What the player draws on. */
export interface Stage {
  /** Resolves once the book has a size (calls wait for it). */
  ready(): Promise<void>;
  /** The page size now (read on every frame: it can change mid-move) and the spine's x. */
  size(): { readonly page: Size; readonly spineX: number };
  /**
   * Mounts what a move shows (a turn's faces, a swinging board); resolves once on screen. A
   * `peek` (a corner lifting under the mouse) leaves the pages usable.
   */
  begin(
    move: BoardMove | TurnMove | SlideMove,
    options?: { readonly peek?: boolean },
  ): Promise<void>;
  /** One frame of a turn: the pulled corner (which one, and where, in page coordinates). */
  turn(move: TurnMove, corner: Point, which: Corner): void;
  /** One frame of a board: its angle, and the book's offset in pixels. */
  board(move: BoardMove, degrees: number, shiftPx: number): void;
  /** One frame of a slide (one page at a time): the book's offset in pixels, `e` of the way. */
  slide(move: SlideMove, shiftPx: number, e: number): void;
  /** Fades the pages (and the boards, if the book's outline changes on the way to `to`) out or back in. */
  fade(out: boolean, to: number): void;
  /** Lays the book at `at`, at rest; resolves once on screen. */
  land(at: number): Promise<void>;
}

export interface PlayerOptions {
  readonly stage: Stage;
  readonly book: () => Book;
  readonly settings: () => Readonly<Settings>;
  /** After a call (or a drag) lands somewhere new. */
  readonly onSettle?: (at: number) => void;
  readonly clock?: Clock;
}

/** The book held for a drag or a peek: nothing else plays until it's released. */
export interface Lease {
  /** A tween under the lease; `false` if cancelled. */
  animate(ms: number, onFrame: (k: number) => void): Promise<boolean>;
  /** Stops the lease's running tween (its `animate` resolves `false`). */
  stop(): void;
  /** Lays the book at `at` (where it was, or where the drag turned it). */
  land(at: number): Promise<void>;
  /** Whether the lease still holds (not cancelled with the player). */
  readonly live: boolean;
  release(): void;
}

export interface Player {
  /** Where the book is. */
  readonly at: number;
  /** Whether a call, a drag or a peek is playing. */
  readonly busy: boolean;
  /**
   * Plays the moves `plan` gives from where the book is when the call starts. A call made
   * while another plays waits for it; only the latest waiting call is kept (one it replaces
   * resolves `false`). Resolves `true` once played, `false` if there was nothing to do or it
   * was replaced or cancelled. Rejects if `onSettle` throws: the move has landed, and the next
   * call plays.
   */
  run(plan: (at: number) => readonly Move[]): Promise<boolean>;
  /**
   * Holds the book for a drag or a peek, or returns null if busy. A call arriving meanwhile
   * waits for the release, and `onPreempt` (a peek's) is asked to end it early.
   */
  hold(onPreempt?: () => void): Lease | null;
  /** Stops everything at once: every pending call resolves `false`. The player stays usable. */
  cancel(): void;
  /** Sets the position without playing (after `cancel`, e.g. on a layout change). */
  place(at: number): void;
  /** Asks a peek in play to end now (its `onPreempt`); nothing else stops. */
  endPeek(): void;
}

interface Call {
  readonly plan: (at: number) => readonly Move[];
  readonly resolve: (played: boolean) => void;
  /** A callback of the project's threw: its error goes to the caller. */
  readonly reject: (error: unknown) => void;
}

/** A player starting at `at`. */
export function createPlayer(options: PlayerOptions, at: number): Player {
  const { stage } = options;
  const clock = options.clock ?? browserClock;
  /** Bumped by `cancel`: anything started before it stops at its next step. */
  let generation = 0;
  let busy = false;
  let current: Call | null = null;
  let waiting: Call | null = null;
  let lease: { preempt?: () => void } | null = null;
  let running: Tween | null = null;

  const animate = (ms: number, onFrame: (k: number) => void): Promise<boolean> => {
    running = tween(ms, onFrame, clock);
    return running.done;
  };

  const next = () => {
    busy = false;
    current = null;
    lease = null;
    const call = waiting;
    waiting = null;
    if (call) void start(call);
  };

  /** One move; false if cancelled on the way. */
  const play = async (move: Move, gen: number): Promise<boolean> => {
    const settings = options.settings();
    const book = options.book();
    const ms = moveDuration(book, move, settings);
    const alive = () => gen === generation;
    if (move.type === "fade") {
      stage.fade(true, move.to);
      if (!(await animate(ms, () => {})) || !alive()) return false;
      await stage.land(move.to);
      if (!alive()) return false;
      at = move.to;
      stage.fade(false, move.to);
      return true;
    }
    await stage.begin(move);
    if (!alive()) return false;
    const from = at;
    let finished: boolean;
    if (move.type === "slide") {
      finished = await animate(ms, (k) => {
        const e = easeInOut(k);
        const shift =
          bookShift(book, from) + (bookShift(book, move.to) - bookShift(book, from)) * e;
        stage.slide(move, shift * stage.size().page.width, e);
      });
    } else if (move.type === "board") {
      finished = await animate(ms, (k) => {
        const e = easeInOut(k);
        const shift =
          bookShift(book, from) + (bookShift(book, move.to) - bookShift(book, from)) * e;
        stage.board(move, boardAngle(move.board, move.open, e), shift * stage.size().page.width);
      });
    } else {
      finished = await animate(ms, (k) => {
        const size = stage.size().page;
        const rest = cornerRest("bottom", size);
        const turned = cornerTurned("bottom", size);
        const path = { corner: "bottom" as const, size, lift: settings.turnLift * size.height };
        const start = move.reverse ? turned : rest;
        stage.turn(move, cornerAt(k, start, move.reverse ? rest : turned, path), "bottom");
      });
    }
    if (!finished || !alive()) return false;
    await stage.land(move.to);
    if (!alive()) return false;
    at = move.to;
    return true;
  };

  const start = async (call: Call) => {
    busy = true;
    current = call;
    const gen = generation;
    try {
      await stage.ready();
      if (gen !== generation) return call.resolve(false);
      const moves = call.plan(at);
      let played = moves.length > 0;
      for (const move of moves) {
        if (!(await play(move, gen))) {
          played = false;
          break;
        }
      }
      if (gen !== generation) return call.resolve(false);
      if (played) options.onSettle?.(at);
      call.resolve(played);
    } catch (error) {
      call.reject(error);
      // Cancelled on the way, the call has resolved already: the error still has to show.
      if (gen !== generation)
        queueMicrotask(() => {
          throw error;
        });
    } finally {
      // Not after a cancel: another call may be playing by now.
      if (current === call) next();
    }
  };

  return {
    get at() {
      return at;
    },
    get busy() {
      return busy;
    },
    run(plan) {
      return new Promise<boolean>((resolve, reject) => {
        const call = { plan, resolve, reject };
        if (!busy) return void start(call);
        waiting?.resolve(false);
        waiting = call;
        lease?.preempt?.();
      });
    },
    hold(onPreempt) {
      if (busy) return null;
      busy = true;
      const gen = generation;
      const held = { preempt: onPreempt };
      lease = held;
      const live = () => gen === generation && lease === held;
      return {
        get live() {
          return live();
        },
        animate: (ms, onFrame) => (live() ? animate(ms, onFrame) : Promise.resolve(false)),
        stop: () => {
          if (live()) running?.cancel();
        },
        land: async (to) => {
          if (!live()) return;
          await stage.land(to);
          if (!live()) return;
          const moved = to !== at;
          at = to;
          if (!moved) return;
          try {
            options.onSettle?.(at);
          } catch (error) {
            if (live()) next(); // the caller won't get to release it
            throw error;
          }
        },
        release: () => {
          if (live()) next();
        },
      };
    },
    cancel() {
      generation++;
      running?.cancel();
      running = null;
      current?.resolve(false);
      waiting?.resolve(false);
      busy = false;
      current = null;
      waiting = null;
      lease = null;
    },
    place(to) {
      at = to;
    },
    endPeek() {
      lease?.preempt?.();
    },
  };
}
