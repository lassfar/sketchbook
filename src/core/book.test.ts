import { describe, expect, it } from "vitest";
import {
  closedSide,
  convertPosition,
  createBook,
  pageEdges,
  facesAt,
  moveDuration,
  pageInfo,
  planClose,
  planGoTo,
  planStep,
  positionOfPage,
  bookShift,
  turnAt,
} from "./book";
import type { Direction, Face, Layout, Move } from "./types";

/**
 * The reference: the original prototype's own navigation (its turnPlan, step, goTo, closeBook,
 * paint, edges and resize), copied with its side effects turned into a list of moves and made
 * generic over the page count (an odd count padded, the one rule the prototype never needed).
 */
type PrototypeFace =
  | { kind: "inside" }
  | { kind: "backinside" }
  | { kind: "page"; i: number }
  | { kind: "blank" }
  | { kind: "paperback" };

const prototype = (pageCount: number, layout: Layout) => {
  const single = layout === "single";
  const G: PrototypeFace[] = [
    { kind: "inside" },
    ...Array.from({ length: pageCount }, (_, i) => ({ kind: "page" as const, i })),
    ...(pageCount % 2 ? [{ kind: "blank" as const }] : []),
    { kind: "backinside" },
  ];
  const LAST = G.length / 2;
  const CLOSED_BACK = LAST + 1;
  // The model departs from the prototype on one page (one page differs from two only in its
  // page turns): the inside of the front board comes before page 1 (the book
  // slides across between them), the inside of the back board after the last page, and both
  // boards swing on their hinge. The prototype opened straight onto page 1 and faded to the back.
  const SINGLE: (number | null | "back")[] = [
    null,
    0,
    ...Array.from({ length: pageCount }, (_, i) => i + 1),
    G.length - 1,
    "back",
  ];
  const S_LAST = SINGLE.length - 2;
  const lastOpen = () => (single ? S_LAST : LAST);
  const closedBackAt = () => (single ? SINGLE.length - 1 : CLOSED_BACK);
  const face = (f: PrototypeFace): Face =>
    f.kind === "inside"
      ? { kind: "board", board: "front" }
      : f.kind === "backinside"
        ? { kind: "board", board: "back" }
        : f.kind === "page"
          ? { kind: "page", index: f.i }
          : { kind: "blank" };
  const g = (k: number | null | "back" | undefined) => G[k as number]!;

  const turnPlan = (at: number, dir: Direction) => {
    const si = at;
    const spread = at;
    if (single) {
      // A page's back is blank, except the last page's onto the inside back board (shown
      // beside it, as on the last spread: the model's departure above).
      const flapOf = (front: PrototypeFace, under: PrototypeFace): PrototypeFace =>
        under.kind === "backinside" ? front : { kind: "paperback" };
      if (dir > 0) {
        if (!(si >= 2 && si < S_LAST)) return null;
        const front = g(SINGLE[si]);
        const under = g(SINGLE[si + 1]);
        return { front, flap: flapOf(front, under), under };
      }
      if (!(si >= 3 && si <= S_LAST)) return null;
      const front = g(SINGLE[si - 1]);
      const under = g(SINGLE[si]);
      return { front, flap: flapOf(front, under), under, reverse: true };
    }
    if (dir > 0) {
      return spread >= 1 && spread < LAST
        ? { front: G[2 * spread - 1]!, flap: G[2 * spread]!, under: G[2 * spread + 1]! }
        : null;
    }
    return spread >= 2 && spread <= LAST
      ? { front: G[2 * spread - 2]!, flap: G[2 * spread - 3]!, under: G[2 * spread - 4]! }
      : null;
  };

  const step = (k: number, dir: Direction, reduced: boolean): Move[] => {
    const next = k + dir;
    if (next < 0 || next > closedBackAt()) return [];
    if (reduced) return [{ type: "fade", to: next }];
    if (dir > 0 && k === 0) return [{ type: "board", board: "front", open: true, to: 1 }];
    if (dir < 0 && k === 1) return [{ type: "board", board: "front", open: false, to: 0 }];
    if (dir > 0 && k === lastOpen()) {
      return [{ type: "board", board: "back", open: false, to: single ? next : CLOSED_BACK }];
    }
    if (dir < 0 && k === closedBackAt()) {
      return [{ type: "board", board: "back", open: true, to: single ? next : LAST }];
    }
    if (single && (k === 1 ? dir > 0 : k === 2 && dir < 0)) return [{ type: "slide", to: next }];
    const plan = turnPlan(k, dir);
    if (!plan) return [];
    const turn = {
      front: face(plan.front),
      flap: face(plan.flap),
      under: face(plan.under),
    };
    if ("reverse" in plan) return [{ type: "turn", to: next, dir: 1, reverse: true, ...turn }];
    return [{ type: "turn", to: next, dir: single ? 1 : dir, reverse: false, ...turn }];
  };

  const goTo = (at: number, target: number, reduced: boolean): Move[] => {
    if (target === at) return [];
    const moves: Move[] = [];
    let now = at;
    const play = (ms: Move[]) => {
      moves.push(...ms);
      if (ms.length) now = ms[ms.length - 1]!.to;
    };
    if (now === 0 && target > 0) {
      play(step(1 - 1, 1, reduced));
      if (target === 1) return moves;
    }
    const dir: Direction = target > now ? 1 : -1;
    // One page, closing from a page: the slide back to the inside front board, then the swing.
    if (single && !reduced && target === 0 && now >= 2 && pageCount > 0) {
      if (now > 2) play([{ type: "fade", to: 2 }]);
      play(step(2, -1, reduced));
      play(step(1, -1, reduced));
      return moves;
    }
    if (Math.abs(target - now) > 1 || reduced) {
      play([{ type: "fade", to: reduced ? target : target - dir }]);
      if (reduced) return moves;
    }
    if (now !== target) play(step(now, dir, reduced));
    return moves;
  };

  const close = (k: number, reduced: boolean): Move[] => {
    if (k === closedBackAt()) return [];
    if (single && !reduced && k >= 2 && pageCount > 0) return goTo(k, 0, reduced);
    if (k > 1) return [{ type: "fade", to: 1 }, ...step(1, -1, reduced)];
    if (k === 1) return step(1, -1, reduced);
    return [];
  };

  const paint = (at: number) => {
    const st = at === 0 ? "front" : at === closedBackAt() ? "back" : null;
    if (single) {
      const k = SINGLE[at];
      if (at === 1) return { left: face(G[0]!), right: pageCount ? face(G[1]!) : null };
      if (at === S_LAST)
        return { left: pageCount ? face(G[pageCount]!) : null, right: face(G.at(-1)!) };
      return {
        left: null,
        right:
          typeof k === "number" ? face(G[k]!) : st === "front" && pageCount ? face(G[1]!) : null,
      };
    }
    return {
      left: at >= 1 && at <= LAST ? face(G[2 * at - 2]!) : null,
      right: at >= 1 && at <= LAST ? face(G[2 * at - 1]!) : at === 0 ? face(G[1]!) : null,
    };
  };

  const edgesAt = (at: number) => {
    const st = at === 0 ? "front" : at === closedBackAt() ? "back" : null;
    const total = closedBackAt();
    // One page (the model's departure above): the pages under the one showing.
    const open = single
      ? pageCount > 0
        ? Math.max(0, pageCount + 1 - Math.max(at, 2)) / pageCount
        : 0
      : Math.min(1, Math.max(0, (total - 1 - at) / (total - 2)));
    const insideBack = single && at === S_LAST && pageCount > 0; // the last page's stack, left
    const right = st === "front" ? 1 : st === "back" || insideBack ? 0 : open;
    const left = single
      ? insideBack
        ? (pageCount - 1) / pageCount
        : 0
      : st === "front"
        ? 0
        : st === "back"
          ? 1
          : 1 - right;
    return { left, right };
  };

  /** Its resize: spread → single, and single → spread. */
  const toSingle = (spread: number) =>
    spread === 0
      ? 0
      : spread === CLOSED_BACK
        ? SINGLE.length - 1
        : Math.max(1, SINGLE.indexOf(2 * spread - 1));
  const toSpread = (si: number) => {
    const k = SINGLE[si];
    return si === 0
      ? 0
      : k === "back"
        ? CLOSED_BACK
        : Math.min(LAST, Math.max(1, Math.round(((k as number) + 1) / 2)));
  };

  return { step, goTo, close, paint, edgesAt, toSingle, toSpread, last: closedBackAt() };
};

const COUNTS = [52, 0, 1, 2, 3, 4, 5];
/** The one place the model departs from the prototype's steps: a phone book with no pages fades. */
const NO_PAGES_ON_A_PHONE = (count: number, layout: Layout) => count === 0 && layout === "single";
const LAYOUTS: Layout[] = ["spread", "single"];
const each = (fn: (count: number, layout: Layout) => void) => {
  for (const count of COUNTS) for (const layout of LAYOUTS) fn(count, layout);
};
const range = (n: number) => Array.from({ length: n + 1 }, (_, i) => i);
const end = (moves: Move[]) => moves[moves.length - 1]?.to;

describe("the book matches the prototype", () => {
  it("lays out the same faces at every position", () => {
    each((count, layout) => {
      const book = createBook({ pageCount: count, layout });
      const ref = prototype(count, layout);
      expect(book.closedBack).toBe(ref.last);
      for (const at of range(book.closedBack)) {
        expect(facesAt(book, at), `${layout} ${count} @${at}`).toEqual(ref.paint(at));
      }
    });
  });

  it("plans every step the same, both ways, with and without reduced motion", () => {
    each((count, layout) => {
      const book = createBook({ pageCount: count, layout });
      const ref = prototype(count, layout);
      for (const at of range(book.closedBack)) {
        for (const dir of [1, -1] as const) {
          for (const reduced of [false, true]) {
            const expected = ref.step(at, dir, reduced);
            const label = `${layout} ${count} @${at} ${dir}`;
            if (NO_PAGES_ON_A_PHONE(count, layout)) {
              expect(planStep(book, at, dir, { reduceMotion: reduced }), label).toEqual(
                expected.map((m) => ({ type: "fade", to: m.to })),
              );
            } else
              expect(planStep(book, at, dir, { reduceMotion: reduced }), label).toEqual(expected);
          }
        }
      }
    });
  });

  it("plans every jump the same; with reduced motion, one fade where the prototype faded twice", () => {
    each((count, layout) => {
      const book = createBook({ pageCount: count, layout });
      const ref = prototype(count, layout);
      for (const at of range(book.closedBack)) {
        for (const target of range(book.closedBack)) {
          const label = `${layout} ${count} ${at}→${target}`;
          const expected = ref.goTo(at, target, false);
          expect(planGoTo(book, at, target), label).toEqual(
            NO_PAGES_ON_A_PHONE(count, layout)
              ? expected.map((m) => ({ type: "fade", to: m.to }))
              : expected,
          );
          const reduced = planGoTo(book, at, target, { reduceMotion: true });
          expect(reduced, label).toEqual(target === at ? [] : [{ type: "fade", to: target }]);
          expect(end(reduced) ?? at, label).toBe(end(ref.goTo(at, target, true)) ?? at);
        }
      }
    });
  });

  it("closes the same way; with reduced motion, one fade to the cover", () => {
    each((count, layout) => {
      const book = createBook({ pageCount: count, layout });
      const ref = prototype(count, layout);
      for (const at of range(book.closedBack)) {
        const expected = ref.close(at, false);
        expect(planClose(book, at), `${layout} ${count} @${at}`).toEqual(
          NO_PAGES_ON_A_PHONE(count, layout)
            ? expected.map((m) => ({ type: "fade", to: m.to }))
            : expected,
        );
        const reduced = planClose(book, at, { reduceMotion: true });
        expect(end(reduced) ?? at).toBe(end(ref.close(at, true)) ?? at);
        expect(reduced.length).toBeLessThanOrEqual(1);
      }
    });
  });

  it("draws the same page-block edges wherever the prototype could", () => {
    each((count, layout) => {
      const book = createBook({ pageCount: count, layout });
      const ref = prototype(count, layout);
      if (book.closedBack <= 2) return; // the prototype divides by zero there (see below)
      for (const at of range(book.closedBack)) expect(pageEdges(book, at)).toEqual(ref.edgesAt(at));
    });
  });

  it("keeps the place when a phone turns, as the prototype did (but from the last spread)", () => {
    for (const count of COUNTS) {
      const spread = createBook({ pageCount: count, layout: "spread" });
      const single = createBook({ pageCount: count, layout: "single" });
      const ref = prototype(count, "spread");
      for (const si of range(single.closedBack)) {
        expect(convertPosition(single, si, spread), `${count} single ${si}`).toBe(ref.toSpread(si));
      }
      for (const at of range(spread.closedBack)) {
        const right = facesAt(spread, at).right;
        if (at > 0 && at < spread.closedBack && right?.kind !== "page") continue; // fixed below
        expect(convertPosition(spread, at, single), `${count} spread ${at}`).toBe(ref.toSingle(at));
      }
    }
  });
});

describe("the book's own rules", () => {
  it("pads an odd count with a blank page on two pages, not on one", () => {
    const spread = createBook({ pageCount: 3, layout: "spread" });
    expect(spread.faces.map((f) => f.kind)).toEqual([
      "board",
      "page",
      "page",
      "page",
      "blank",
      "board",
    ]);
    expect(spread.closedBack).toBe(4);
    // One page: the boards' insides around the pages (no blank page).
    const single = createBook({ pageCount: 3, layout: "single" });
    expect(single.faces.map((f) => f.kind)).toEqual(["board", "page", "page", "page", "board"]);
    expect([single.lastOpen, single.closedBack]).toEqual([5, 6]);
  });

  it("refuses a page count that isn't a whole number ≥ 0", () => {
    expect(() => createBook({ pageCount: -1, layout: "spread" })).toThrow(RangeError);
    expect(() => createBook({ pageCount: 2.5, layout: "spread" })).toThrow(RangeError);
  });

  it("keeps the first page waiting under the closed front board", () => {
    const book = createBook({ pageCount: 52, layout: "spread" });
    expect(facesAt(book, 0)).toEqual({ left: null, right: { kind: "page", index: 0 } });
    expect(closedSide(book, 0)).toBe("front");
    expect(closedSide(book, book.closedBack)).toBe("back");
    expect(closedSide(book, 3)).toBeNull();
  });

  it("turns no paper next to a board", () => {
    const book = createBook({ pageCount: 52, layout: "spread" });
    expect(turnAt(book, 0, 1)).toBeNull();
    expect(turnAt(book, 1, -1)).toBeNull();
    expect(turnAt(book, book.lastOpen, 1)).toBeNull();
    expect(turnAt(book, 1, 1)).toMatchObject({ dir: 1, front: { kind: "page", index: 0 } });
    expect(turnAt(book, 2, -1)).toMatchObject({ dir: -1, front: { kind: "page", index: 1 } });
  });

  it("ends a far jump on a board when the target is closed", () => {
    const book = createBook({ pageCount: 52, layout: "spread" });
    expect(planGoTo(book, 10, 0)).toEqual([
      { type: "fade", to: 1 },
      { type: "board", board: "front", open: false, to: 0 },
    ]);
    expect(planGoTo(book, 3, book.closedBack)).toEqual([
      { type: "fade", to: book.lastOpen },
      { type: "board", board: "back", open: false, to: book.closedBack },
    ]);
  });

  it("opens the cover, then fades and turns to a year (page 11)", () => {
    const book = createBook({ pageCount: 52, layout: "spread" });
    const year2010 = positionOfPage(book, 11);
    expect(year2010).toBe(7);
    expect(planGoTo(book, 0, year2010).map((m) => m.type)).toEqual(["board", "fade", "turn"]);
  });

  it("on a phone, swings the front board shut going back from the first page", () => {
    const book = createBook({ pageCount: 52, layout: "single" });
    expect(planStep(book, 1, -1)).toEqual([{ type: "board", board: "front", open: false, to: 0 }]);
    expect(planStep(book, 3, -1)[0]).toMatchObject({ type: "turn", dir: 1, reverse: true });
  });

  it("fades through a book with no pages on a phone", () => {
    const book = createBook({ pageCount: 0, layout: "single" });
    expect(planStep(book, 0, 1)).toEqual([{ type: "fade", to: 1 }]);
    expect(planClose(book, 0)).toEqual([]);
  });

  it("never gives NaN edges, even for tiny books", () => {
    for (const count of [0, 1, 2, 3]) {
      for (const layout of LAYOUTS) {
        const book = createBook({ pageCount: count, layout });
        for (const at of range(book.closedBack)) {
          const e = pageEdges(book, at);
          for (const v of [e.left, e.right]) {
            expect(Number.isNaN(v)).toBe(false);
            expect(v).toBeGreaterThanOrEqual(0);
            expect(v).toBeLessThanOrEqual(1);
          }
        }
      }
    }
  });

  it("centres a closed book on two pages only", () => {
    const spread = createBook({ pageCount: 52, layout: "spread" });
    expect(bookShift(spread, 0)).toBe(-0.5);
    expect(bookShift(spread, spread.closedBack)).toBe(0.5);
    expect(bookShift(spread, 5)).toBe(0);
    expect(bookShift(createBook({ pageCount: 52, layout: "single" }), 0)).toBe(0);
  });

  it("names the readable pages: never a board's inside or a blank", () => {
    const book = createBook({ pageCount: 3, layout: "spread" });
    expect(pageInfo(book, 0)).toEqual({ closed: "front", pages: [], inside: null, total: 3 });
    expect(pageInfo(book, 1)).toEqual({ closed: null, pages: [0], inside: null, total: 3 });
    expect(pageInfo(book, 2)).toEqual({ closed: null, pages: [1, 2], inside: null, total: 3 });
    // blank | board: what's read is the inside of the back board
    expect(pageInfo(book, 3)).toEqual({ closed: null, pages: [], inside: "back", total: 3 });
    expect(pageInfo(book, 4)).toEqual({ closed: "back", pages: [], inside: null, total: 3 });
    // One page: each inside alone in the frame (page 1 lies outside it at 1).
    const single = createBook({ pageCount: 3, layout: "single" });
    expect(pageInfo(single, 1)).toEqual({ closed: null, pages: [], inside: "front", total: 3 });
    expect(pageInfo(single, 2).pages).toEqual([0]);
    expect(pageInfo(single, 5)).toEqual({ closed: null, pages: [], inside: "back", total: 3 });
    const even = createBook({ pageCount: 52, layout: "spread" });
    expect(pageInfo(even, even.lastOpen).pages).toEqual([51]);
  });

  it("finds the position of a page, and refuses one that isn't there", () => {
    const spread = createBook({ pageCount: 52, layout: "spread" });
    expect(positionOfPage(spread, 0)).toBe(1);
    expect(positionOfPage(spread, 1)).toBe(2);
    expect(positionOfPage(spread, 2)).toBe(2);
    expect(positionOfPage(spread, 51)).toBe(27);
    expect(positionOfPage(createBook({ pageCount: 52, layout: "single" }), 0)).toBe(2);
    expect(positionOfPage(createBook({ pageCount: 52, layout: "single" }), 51)).toBe(53);
    expect(() => positionOfPage(spread, 52)).toThrow(RangeError);
  });

  it("lands on the last page from the last spread (the prototype fell back to page 1)", () => {
    const spread = createBook({ pageCount: 52, layout: "spread" });
    const single = createBook({ pageCount: 52, layout: "single" });
    expect(convertPosition(spread, spread.lastOpen, single)).toBe(53);
    // blank | board: the inside of the back board, one page's own (n + 2)
    const odd = createBook({ pageCount: 3, layout: "spread" });
    expect(convertPosition(odd, 3, createBook({ pageCount: 3, layout: "single" }))).toBe(5);
  });

  it("lands on the inside front board from a book with no pages, and keeps faces frozen", () => {
    const empty = createBook({ pageCount: 0, layout: "spread" });
    expect(convertPosition(empty, 1, createBook({ pageCount: 4, layout: "single" }))).toBe(1);
    const book = createBook({ pageCount: 4, layout: "spread" });
    expect(book.faces.every((f) => Object.isFrozen(f))).toBe(true);
  });

  it("comes back to the same spread from a phone", () => {
    for (const count of [52, 4, 2]) {
      const spread = createBook({ pageCount: count, layout: "spread" });
      const single = createBook({ pageCount: count, layout: "single" });
      for (const at of range(spread.closedBack)) {
        expect(
          convertPosition(single, convertPosition(spread, at, single), spread),
          `${count} @${at}`,
        ).toBe(at);
      }
    }
  });

  it("gives the last page when the one shown is gone, never the back cover's inside", () => {
    for (const layout of ["spread", "single"] as const) {
      for (const from of range(8).map((pageCount) => createBook({ pageCount, layout }))) {
        for (const to of range(from.pageCount).map((n) => createBook({ pageCount: n, layout }))) {
          for (const at of range(from.closedBack)) {
            const shown = pageInfo(from, at).pages.at(-1);
            if (shown === undefined) continue;
            const got = pageInfo(to, convertPosition(from, at, to));
            const label = `${layout} ${from.pageCount} -> ${to.pageCount} @${at}`;
            if (to.pageCount) {
              expect(got.pages, label).toContain(Math.min(shown, to.pageCount - 1));
            } else {
              expect(got.inside, label).toBe("front");
            }
          }
        }
      }
    }
  });

  it("times each move by the settings", () => {
    const settings = { turnMs: 1, reverseTurnMs: 2, boardMs: 3, boardSingleMs: 4, fadeMs: 5 };
    const spread = createBook({ pageCount: 52, layout: "spread" });
    const single = createBook({ pageCount: 52, layout: "single" });
    expect(moveDuration(spread, planStep(spread, 2, 1)[0]!, settings)).toBe(1);
    expect(moveDuration(single, planStep(single, 3, -1)[0]!, settings)).toBe(2);
    expect(moveDuration(spread, planStep(spread, 0, 1)[0]!, settings)).toBe(3);
    expect(moveDuration(single, planStep(single, 0, 1)[0]!, settings)).toBe(4);
    expect(moveDuration(spread, { type: "fade", to: 3 }, settings)).toBe(5);
  });

  it("refuses a position the book doesn't have", () => {
    const book = createBook({ pageCount: 4, layout: "spread" });
    expect(() => facesAt(book, 5)).toThrow(RangeError);
    expect(() => turnAt(book, 1.5, 1)).toThrow(RangeError);
    expect(() => closedSide(book, 99)).toThrow(RangeError);
    expect(() => planStep(book, -1, 1)).toThrow(RangeError);
    expect(() => planGoTo(book, 0, 1.5)).toThrow(RangeError);
  });
});

describe("one page at a time: both insides, as on the first and last spreads", () => {
  const book = createBook({ pageCount: 12, layout: "single" });

  it("swings the front board open onto its inside, then slides across to page 1", () => {
    expect(planStep(book, 0, 1)).toEqual([{ type: "board", board: "front", open: true, to: 1 }]);
    expect(planStep(book, 1, 1)).toEqual([{ type: "slide", to: 2 }]);
    expect(planStep(book, 2, -1)).toEqual([{ type: "slide", to: 1 }]);
    expect(planStep(book, 1, -1)).toEqual([{ type: "board", board: "front", open: false, to: 0 }]);
    expect(turnAt(book, 1, 1)).toBeNull(); // no paper turns onto the inside of a board
    expect(turnAt(book, 2, -1)).toBeNull();
    expect(planStep(book, 2, 1)).toEqual([expect.objectContaining({ type: "turn", to: 3 })]);
    expect(planStep(book, 1, 1, { reduceMotion: true })).toEqual([{ type: "fade", to: 2 }]);
  });

  it("closes from a page by sliding back to the inside, then swinging shut", () => {
    expect(planClose(book, 2)).toEqual([
      { type: "slide", to: 1 },
      { type: "board", board: "front", open: false, to: 0 },
    ]);
    expect(planClose(book, 7)).toEqual([
      { type: "fade", to: 2 },
      { type: "slide", to: 1 },
      { type: "board", board: "front", open: false, to: 0 },
    ]);
    expect(planGoTo(book, 7, 0)).toEqual(planClose(book, 7));
    expect(planClose(book, 7, { reduceMotion: true })).toEqual([{ type: "fade", to: 0 }]);
  });

  it("turns the last page away onto the inside of the back board, then closes the board", () => {
    expect(planStep(book, 13, 1)).toEqual([
      expect.objectContaining({ type: "turn", to: 14, under: { kind: "board", board: "back" } }),
    ]);
    expect(planStep(book, 14, 1)).toEqual([{ type: "board", board: "back", open: false, to: 15 }]);
    expect(planStep(book, 15, -1)).toEqual([{ type: "board", board: "back", open: true, to: 14 }]);
    expect(planStep(book, 14, -1)).toEqual([
      expect.objectContaining({ type: "turn", to: 13, reverse: true }),
    ]);
  });

  it("slides a whole page to centre each inside and the closed back board", () => {
    expect(bookShift(book, 0)).toBe(0);
    expect(bookShift(book, 1)).toBe(1);
    expect(bookShift(book, 2)).toBe(0);
    expect(bookShift(book, 14)).toBe(0);
    expect(bookShift(book, book.closedBack)).toBe(1);
  });

  it("counts the pages under the one showing as its edge (page 1's and the last page's too)", () => {
    expect(pageEdges(book, 1)).toEqual({ left: 0, right: 11 / 12 });
    expect(pageEdges(book, 2)).toEqual({ left: 0, right: 11 / 12 });
    expect(pageEdges(book, 13)).toEqual({ left: 0, right: 0 });
    expect(pageEdges(book, 14)).toEqual({ left: 11 / 12, right: 0 }); // the last page's stack, left
  });

  it("keeps the place when the phone turns at either inside", () => {
    const spread = createBook({ pageCount: 12, layout: "spread" });
    expect(convertPosition(book, 1, spread)).toBe(1);
    expect(convertPosition(book, 14, spread)).toBe(spread.lastOpen);
    expect(convertPosition(spread, 1, book)).toBe(2); // page 1 is read on the first spread
    expect(convertPosition(spread, spread.lastOpen, book)).toBe(13); // its left page, the last
  });

  it("gives a book with no pages its two insides, fading between them", () => {
    const empty = createBook({ pageCount: 0, layout: "single" });
    expect([empty.lastOpen, empty.closedBack]).toEqual([2, 3]);
    expect(facesAt(empty, 1)).toEqual({ left: { kind: "board", board: "front" }, right: null });
    expect(planStep(empty, 1, 1)).toEqual([{ type: "fade", to: 2 }]);
    expect(pageInfo(empty, 1).inside).toBe("front");
    expect(pageInfo(empty, 2).inside).toBe("back");
  });
});
