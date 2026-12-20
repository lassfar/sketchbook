import { describe, expect, it, vi } from "vitest";
import { createBook, planGoTo, planStep } from "../../core/src/book";
import { DEFAULTS } from "../../core/src/defaults";
import type { Clock } from "../../core/src/tween";
import type { Layout } from "../../core/src/types";
import { createPlayer, type Stage } from "./player";

const size = { width: 400, height: 563 };

/** A clock the test drives, and a stage that records what it's asked to draw. */
const setup = (at = 1, pageCount = 8, layout: Layout = "spread") => {
  let time = 0;
  let pending: (() => void) | null = null;
  const clock: Clock = {
    now: () => time,
    frame: (callback) => {
      pending = callback;
      return 1;
    },
    cancelFrame: () => {
      pending = null;
    },
  };
  const log: string[] = [];
  const corners: { x: number; y: number }[] = [];
  const shifts: number[] = [];
  const stage: Stage = {
    ready: () => Promise.resolve(),
    size: () => ({ page: size, spineX: size.width }),
    begin: async (move) => void log.push(`begin ${move.type} ${move.to}`),
    turn: (_move, corner) => void corners.push(corner),
    board: () => {},
    slide: (_move, shiftPx) => void shifts.push(shiftPx),
    fade: (out) => void log.push(out ? "fade out" : "fade in"),
    land: async (to) => void log.push(`land ${to}`),
  };
  const book = createBook({ pageCount, layout });
  const onSettle = vi.fn();
  const player = createPlayer(
    { stage, book: () => book, settings: () => DEFAULTS, onSettle, clock },
    at,
  );
  /** Lets promises settle, then advances time by `ms` in frames of 16 ms. */
  const run = async (ms: number) => {
    for (let t = 0; t <= ms; t += 16) {
      await Promise.resolve();
      await Promise.resolve();
      time += 16;
      const frame = pending;
      pending = null;
      frame?.();
    }
    for (let i = 0; i < 5; i++) await Promise.resolve();
  };
  return { player, book, log, corners, shifts, onSettle, run };
};

describe("the player", () => {
  it("plays the next call after a callback throws, and rejects the one that met the error", async () => {
    const { player, book, run, onSettle } = setup();
    const error = new Error("the project's callback");
    onSettle.mockImplementationOnce(() => {
      throw error;
    });
    const first = player.run((at) => planStep(book, at, 1));
    const failed = expect(first).rejects.toBe(error);
    const second = player.run((at) => planStep(book, at, 1));
    await run(2500);
    await failed;
    await expect(second).resolves.toBe(true);
    expect(player.at).toBe(3);
    expect(player.busy).toBe(false);
  });

  it("lets go of the book when a callback throws as a drag lands", async () => {
    const { player, book, run, onSettle } = setup();
    const error = new Error("the project's callback");
    onSettle.mockImplementationOnce(() => {
      throw error;
    });
    const lease = player.hold()!;
    await expect(lease.land(2)).rejects.toBe(error);
    expect(lease.live).toBe(false);
    const next = player.run((at) => planStep(book, at, 1));
    await run(1000);
    await expect(next).resolves.toBe(true);
  });

  it("starts a call that was already waiting when a drag's callback throws", async () => {
    const { player, book, run, onSettle } = setup();
    const error = new Error("the project's callback");
    onSettle.mockImplementationOnce(() => {
      throw error;
    });
    const lease = player.hold()!;
    const waiting = player.run((at) => planStep(book, at, 1));
    await expect(lease.land(2)).rejects.toBe(error);
    await run(1000);
    await expect(waiting).resolves.toBe(true);
    expect(player.at).toBe(3);
  });

  it("still reports the error of a callback that cancels its call, then throws", async () => {
    const { player, book, run, onSettle } = setup();
    const error = new Error("the project's callback");
    onSettle.mockImplementationOnce(() => {
      player.cancel();
      throw error;
    });
    const later: (() => void)[] = [];
    vi.stubGlobal("queueMicrotask", (task: () => void) => void later.push(task));
    try {
      const call = player.run((at) => planStep(book, at, 1));
      await run(1000);
      await expect(call).resolves.toBe(false);
    } finally {
      vi.unstubAllGlobals();
    }
    expect(later).toHaveLength(1);
    expect(later[0]).toThrow(error);
    expect(player.busy).toBe(false);
  });

  it("plays a turn to its end along the lifted arc, then lands and settles", async () => {
    const { player, book, log, corners, onSettle, run } = setup(1);
    const done = player.run((at) => planStep(book, at, 1));
    expect(player.busy).toBe(true);
    await run(1000);
    await expect(done).resolves.toBe(true);
    expect(log).toEqual(["begin turn 2", "land 2"]);
    // The first frame, one frame in: near the corner's rest.
    expect(corners[0]!.x).toBeGreaterThan(395);
    expect(corners[0]!.y).toBeGreaterThan(540);
    expect(corners.at(-1)!.x).toBeCloseTo(-400);
    expect(Math.min(...corners.map((c) => c.y))).toBeLessThan(563 - 100); // lifted on the way
    expect(player.at).toBe(2);
    expect(onSettle).toHaveBeenCalledOnce();
    expect(player.busy).toBe(false);
  });

  it("plays a slide (one page): the book's offset eases from one place to the next, then lands", async () => {
    // From the inside of the front board (slid a page right) across to page 1 (not slid).
    const { player, book, log, shifts, onSettle, run } = setup(1, 8, "single");
    const done = player.run((at) => planStep(book, at, 1));
    await run(1200);
    await expect(done).resolves.toBe(true);
    expect(log).toEqual(["begin slide 2", "land 2"]);
    expect(shifts[0]).toBeGreaterThan(size.width * 0.95);
    expect(shifts.at(-1)).toBeCloseTo(0);
    expect(shifts.every((x, i) => i === 0 || x <= shifts[i - 1]!)).toBe(true); // one way only
    expect(player.at).toBe(2);
    expect(onSettle).toHaveBeenCalledOnce();
  });

  it("cancels a slide like any move: it resolves false and stays where it was", async () => {
    const { player, book, run } = setup(1, 8, "single");
    const done = player.run((at) => planStep(book, at, 1));
    await run(200);
    player.cancel();
    await expect(done).resolves.toBe(false);
    expect(player.at).toBe(1);
  });

  it("plays a far jump as a fade, then one turn, settling once", async () => {
    const { player, book, log, onSettle, run } = setup(1);
    const done = player.run((at) => planGoTo(book, at, 4));
    await run(1400);
    await expect(done).resolves.toBe(true);
    expect(log).toEqual(["fade out", "land 3", "fade in", "begin turn 4", "land 4"]);
    expect(onSettle).toHaveBeenCalledOnce();
  });

  it("queues a call made during a move; a later call replaces the waiting one", async () => {
    const { player, book, run } = setup(1);
    const first = player.run((at) => planStep(book, at, 1));
    const replaced = player.run((at) => planStep(book, at, 1));
    const last = player.run((at) => planStep(book, at, -1));
    await expect(replaced).resolves.toBe(false);
    await run(2200);
    await expect(first).resolves.toBe(true);
    await expect(last).resolves.toBe(true);
    expect(player.at).toBe(1); // forward, then back
  });

  it("resolves false at once when there's nothing to do", async () => {
    const { player, book, log } = setup(0);
    await expect(player.run((at) => planStep(book, at, -1))).resolves.toBe(false);
    expect(log).toEqual([]);
    expect(player.busy).toBe(false);
  });

  it("cancels: the move and the waiting call resolve false, and it plays again after", async () => {
    const { player, book, run } = setup(1);
    const playing = player.run((at) => planStep(book, at, 1));
    const queued = player.run((at) => planStep(book, at, 1));
    await run(200);
    player.cancel();
    await expect(playing).resolves.toBe(false);
    await expect(queued).resolves.toBe(false);
    expect(player.at).toBe(1);
    expect(player.busy).toBe(false);
    const again = player.run((at) => planStep(book, at, 1));
    await run(1000);
    await expect(again).resolves.toBe(true);
  });

  it("holds the book for a drag: calls wait for the release", async () => {
    const { player, book, onSettle, run } = setup(2);
    const lease = player.hold()!;
    expect(player.hold()).toBeNull();
    const call = player.run((at) => planStep(book, at, 1));
    await run(100);
    expect(player.at).toBe(2);
    await lease.land(3); // the drag turned the page
    expect(onSettle).toHaveBeenCalledWith(3);
    lease.release();
    await run(1000);
    await expect(call).resolves.toBe(true);
    expect(player.at).toBe(4);
  });

  it("asks a peek to end early when a call arrives", async () => {
    const { player, book, run } = setup(2);
    const onPreempt = vi.fn();
    const lease = player.hold(onPreempt)!;
    const call = player.run((at) => planStep(book, at, 1));
    expect(onPreempt).toHaveBeenCalledOnce();
    lease.release();
    await run(1000);
    await expect(call).resolves.toBe(true);
  });

  it("ends a peek on demand, and only a peek", () => {
    const { player } = setup(2);
    const onPreempt = vi.fn();
    player.endPeek(); // nothing held
    player.hold(onPreempt)!.release();
    player.endPeek(); // released already
    expect(onPreempt).not.toHaveBeenCalled();
    player.hold(onPreempt);
    player.endPeek();
    expect(onPreempt).toHaveBeenCalledOnce();
  });

  it("a lease dies with a cancel", async () => {
    const { player } = setup(2);
    const lease = player.hold()!;
    player.cancel();
    expect(lease.live).toBe(false);
    await expect(lease.animate(100, () => {})).resolves.toBe(false);
    expect(player.hold()).not.toBeNull();
  });
});
