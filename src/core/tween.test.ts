import { describe, expect, it } from "vitest";
import { clampCorner } from "./geometry";
import { cornerAt, easeInOut, easeInOutSine, easeOut, tween, type Clock } from "./tween";

const size = { width: 400, height: 563 };

/** A clock the test drives: `tick(ms)` advances time and runs the pending frame. */
const fakeClock = () => {
  let time = 0;
  let pending: (() => void) | null = null;
  let next = 1;
  const clock: Clock = {
    now: () => time,
    frame: (callback) => {
      pending = callback;
      return next++;
    },
    cancelFrame: () => {
      pending = null;
    },
  };
  const tick = (ms: number) => {
    time += ms;
    const run = pending;
    pending = null;
    run?.();
  };
  return { clock, tick, waiting: () => pending !== null };
};

describe("easing", () => {
  it("starts at 0, ends at 1, and never goes back", () => {
    for (const ease of [easeInOut, easeInOutSine, easeOut]) {
      expect(ease(0)).toBe(0);
      expect(ease(1)).toBe(1);
      let last = 0;
      for (let x = 0; x <= 1; x += 0.01) {
        expect(ease(x)).toBeGreaterThanOrEqual(last - 1e-12);
        last = ease(x);
      }
    }
    expect(easeInOut(0.5)).toBeCloseTo(0.5);
    expect(easeInOutSine(0.5)).toBeCloseTo(0.5);
  });

  it("a clicked turn starts softer than a board's cubic but not as slow", () => {
    // Sine leaves its rest sooner than the cubic in-out (a board), so a turn feels lighter.
    expect(easeInOutSine(0.1)).toBeGreaterThan(easeInOut(0.1));
    expect(easeInOutSine(0.9)).toBeLessThan(easeInOut(0.9));
  });
});

describe("cornerAt", () => {
  const from = { x: 400, y: 563 };
  const to = { x: -400, y: 563 };

  it("starts and ends on its points", () => {
    expect(cornerAt(0, from, to, { corner: "bottom", size, lift: 112 })).toEqual(from);
    const end = cornerAt(1, from, to, { corner: "bottom", size, lift: 112 });
    expect(end.x).toBeCloseTo(to.x);
    expect(end.y).toBeCloseTo(to.y);
  });

  it("lifts into the page on the way (up from the bottom, down from the top)", () => {
    const k = Math.pow(0.5, 1 / 0.85); // the arc's peak
    expect(cornerAt(k, from, to, { corner: "bottom", size, lift: 112 }).y).toBeLessThan(563 - 100);
    const top = cornerAt(
      k,
      { x: 400, y: 0 },
      { x: -400, y: 0 },
      { corner: "top", size, lift: 112 },
    );
    expect(top.y).toBeGreaterThan(100);
  });

  it("stays clamped to the spine, every frame", () => {
    for (let k = 0; k <= 1; k += 0.05) {
      const p = cornerAt(k, from, to, { corner: "bottom", size, lift: 112 });
      expect(p).toEqual(clampCorner(p, "bottom", size));
    }
  });

  it("keeps a turn's easing with a lift of 0 (`turnLift: 0`): flat, but as soft", () => {
    const at = (lift: number) => cornerAt(0.1, from, to, { corner: "bottom", size, lift });
    expect(at(0).x).toBeCloseTo(at(0.001).x, 2);
    expect(at(0).y).toBeCloseTo(from.y);
  });

  it("eases out without a lift", () => {
    const p = cornerAt(0.5, from, to, { corner: "bottom", size });
    expect(p.x).toBeCloseTo(400 - 800 * easeOut(0.5));
    expect(p.y).toBeCloseTo(563);
  });
});

describe("tween", () => {
  it("runs k from 0 to 1, in order, never outside, then resolves true", async () => {
    const { clock, tick } = fakeClock();
    const ks: number[] = [];
    const t = tween(100, (k) => ks.push(k), clock);
    tick(0);
    tick(40);
    tick(40);
    tick(40);
    expect(await t.done).toBe(true);
    expect(ks).toEqual([0, 0.4, 0.8, 1]);
  });

  it("stops on cancel and resolves false", async () => {
    const { clock, tick, waiting } = fakeClock();
    const ks: number[] = [];
    const t = tween(100, (k) => ks.push(k), clock);
    tick(10);
    t.cancel();
    expect(waiting()).toBe(false);
    expect(await t.done).toBe(false);
    expect(ks).toEqual([0.1]);
  });

  it("stops when onFrame throws, resolving false, and when cancelled from inside onFrame", async () => {
    const { clock, tick, waiting } = fakeClock();
    const broken = tween(
      100,
      () => {
        throw new Error("gone");
      },
      clock,
    );
    expect(() => tick(10)).toThrow("gone");
    expect(await broken.done).toBe(false);
    const self: { t?: ReturnType<typeof tween> } = {};
    self.t = tween(100, () => self.t?.cancel(), clock);
    tick(10);
    expect(waiting()).toBe(false);
    expect(await self.t.done).toBe(false);
  });

  it("resolves false when a 0 ms frame throws", async () => {
    let t: ReturnType<typeof tween> | undefined;
    expect(() => {
      t = tween(0, () => {
        throw new Error("gone");
      });
    }).toThrow("gone");
    expect(t).toBeUndefined();
  });

  it("jumps to the end when it has no time", async () => {
    const ks: number[] = [];
    const t = tween(0, (k) => ks.push(k), fakeClock().clock);
    expect(await t.done).toBe(true);
    expect(ks).toEqual([1]);
  });

  it("touches no browser global on import (it loads in Node)", async () => {
    expect(typeof globalThis.requestAnimationFrame).toBe("undefined");
    await expect(import("./tween")).resolves.toHaveProperty("tween");
  });
});
