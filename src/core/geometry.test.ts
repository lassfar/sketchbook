import { describe, expect, it } from "vitest";
import { DEFAULTS } from "./defaults";
import {
  boardAngle,
  boardGround,
  mixGround,
  singleGround,
  boardShade,
  clampCorner,
  cornerRest,
  cornerTurned,
  edgeThickness,
  flapClip,
  flapMatrix,
  fold,
  foldShading,
  frontClip,
  bookPlacement,
  reflect,
  turnAmount,
} from "./geometry";
import type { Corner, Direction, Point } from "./types";

const size = { width: 400, height: 563 };
const W = size.width;
const H = size.height;

/** A polygon's area (shoelace). */
const area = (poly: readonly Point[]) =>
  Math.abs(
    poly.reduce((sum, a, i) => {
      const b = poly[(i + 1) % poly.length]!;
      return sum + a.x * b.y - b.x * a.y;
    }, 0) / 2,
  );

/** Pointers all over the reachable area, clamped as the drag clamps them. */
const pointers = (corner: Corner) => {
  const out: Point[] = [];
  for (let x = -W; x <= W; x += 37) {
    for (let y = -H / 2; y <= 1.5 * H; y += 53) out.push(clampCorner({ x, y }, corner, size));
  }
  return out;
};

describe("clampCorner", () => {
  it("keeps the corner within a page's width of its spine end, and the diagonal of the other", () => {
    for (const corner of ["top", "bottom"] as const) {
      const cy = corner === "top" ? 0 : H;
      for (const p of pointers(corner)) {
        expect(Math.hypot(p.x, p.y - cy)).toBeLessThanOrEqual(W + 1e-6);
        expect(Math.hypot(p.x, p.y - (H - cy))).toBeLessThanOrEqual(Math.hypot(W, H) + 1e-6);
      }
    }
  });

  it("leaves a reachable point where it is", () => {
    expect(clampCorner({ x: 200, y: 50 }, "top", size)).toEqual({ x: 200, y: 50 });
  });
});

describe("fold", () => {
  it("splits the page into two parts whose areas add up to the page's", () => {
    for (const corner of ["top", "bottom"] as const) {
      for (const p of pointers(corner)) {
        const f = fold(p, corner, size);
        expect(area(f.front) + area(f.flap)).toBeCloseTo(W * H, 3);
      }
    }
  });

  it("lies flat at rest: no flap", () => {
    const f = fold({ x: W, y: H }, "bottom", size);
    expect(f.flap).toEqual([]);
    expect(area(f.front)).toBeCloseTo(W * H);
  });

  it("is all flap once turned to the spine's other side", () => {
    const f = fold({ x: -W, y: H }, "bottom", size);
    expect(area(f.front)).toBeCloseTo(0);
    expect(area(f.flap)).toBeCloseTo(W * H);
  });

  it("reflects across its own line: the line stays put, twice is back", () => {
    for (const p of pointers("top").slice(0, 60)) {
      const f = fold(p, "top", size);
      if (f.distance < 0.5) continue;
      const r = reflect(f, f.mid);
      expect(r.x).toBeCloseTo(f.mid.x);
      expect(r.y).toBeCloseTo(f.mid.y);
      const q = { x: 123, y: 321 };
      const back = reflect(f, reflect(f, q));
      expect(back.x).toBeCloseTo(q.x);
      expect(back.y).toBeCloseTo(q.y);
    }
  });

  it("lands the pulled corner on the pointer", () => {
    const pointer = { x: 150, y: 80 };
    const f = fold(pointer, "top", size);
    const landed = reflect(f, { x: W, y: 0 });
    expect(landed.x).toBeCloseTo(pointer.x);
    expect(landed.y).toBeCloseTo(pointer.y);
  });
});

describe("clips and the flap's matrix", () => {
  it("mirrors the polygons for the side the paper lifts from", () => {
    const f = fold({ x: 100, y: 300 }, "bottom", size);
    expect(frontClip(f, 1, size)).toEqual(f.front);
    expect(frontClip(f, -1, size)).toEqual(f.front.map((q) => ({ x: W - q.x, y: q.y })));
    expect(flapClip(f, -1, size)).toEqual(f.flap);
    expect(flapClip(f, 1, size)).toEqual(f.flap.map((q) => ({ x: W - q.x, y: q.y })));
  });

  /** The prototype's own build of the matrix (its drawTurn), as the reference. */
  const prototypeMatrix = (pointer: Point, corner: Corner, dir: Direction, spineX: number) => {
    const f = fold(pointer, corner, size);
    const toBook = (q: Point) => ({ x: spineX + dir * q.x, y: q.y });
    const flapPage = (u: Point) => ({ x: dir > 0 ? W - u.x : u.x, y: u.y });
    const map = (u: Point) => toBook(reflect(f, flapPage(u)));
    const o0 = map({ x: 0, y: 0 });
    const o1 = map({ x: 1, y: 0 });
    const o2 = map({ x: 0, y: 1 });
    return [o1.x - o0.x, o1.y - o0.y, o2.x - o0.x, o2.y - o0.y, o0.x, o0.y];
  };

  it("matches the prototype's matrix, both directions", () => {
    for (const dir of [1, -1] as const) {
      for (const p of [
        { x: 120, y: 500 },
        { x: -200, y: 400 },
        { x: 350, y: 540 },
      ]) {
        expect(flapMatrix(fold(p, "bottom", size), dir, size, W)).toEqual(
          prototypeMatrix(p, "bottom", dir, W),
        );
      }
    }
  });

  it("lays the flap's corners on their reflections", () => {
    const f = fold({ x: 60, y: 450 }, "bottom", size);
    const [a, b, c, d, e, g] = flapMatrix(f, 1, size, W);
    // The flap face's (0, 0) is the page's outer top corner, mirrored onto the right page.
    const target = reflect(f, { x: W, y: 0 });
    expect(e).toBeCloseTo(W + target.x);
    expect(g).toBeCloseTo(target.y);
    // A reflection keeps lengths: the matrix's columns are unit vectors.
    expect(Math.hypot(a, b)).toBeCloseTo(1);
    expect(Math.hypot(c, d)).toBeCloseTo(1);
  });
});

describe("turnAmount", () => {
  it("is 0 at rest, peaks mid-turn, and reaches at most 45 % of the width", () => {
    const rest = turnAmount(fold({ x: W, y: H }, "bottom", size), size);
    expect(rest.turned).toBe(0);
    expect(rest.lift).toBe(0);
    const mid = turnAmount(fold({ x: 0, y: H }, "bottom", size), size);
    expect(mid.turned).toBeCloseTo(0.5);
    expect(mid.lift).toBeGreaterThan(0.99);
    const end = turnAmount(fold({ x: -W, y: H }, "bottom", size), size);
    expect(end.turned).toBe(1);
    expect(end.reach).toBeCloseTo(W * 0.45);
  });
});

describe("the boards", () => {
  it("swing from where they are to where they go", () => {
    expect(boardAngle("front", true, 0)).toBe(0);
    expect(boardAngle("front", true, 1)).toBe(-180);
    expect(boardAngle("front", false, 1)).toBe(0);
    expect(boardAngle("back", false, 0)).toBe(0);
    expect(boardAngle("back", false, 1)).toBe(-180);
    expect(boardAngle("back", true, 1)).toBe(0);
  });

  it("darken edge-on, and cast a shadow strongest as they rise from a side", () => {
    expect(boardShade(0).tint).toBeCloseTo(0);
    expect(boardShade(-90).tint).toBeCloseTo(0.2);
    for (const a of [0, -90, -180]) expect(boardShade(a).cast).toBeCloseTo(0);
    expect(boardShade(-45).cast).toBeCloseTo(0.55);
    expect(boardShade(-135).cast).toBeCloseTo(0.55);
    expect(boardShade(-30).castSide).toBe("right");
    expect(boardShade(-150).castSide).toBe("left");
    for (let a = 0; a >= -180; a -= 5) expect(boardShade(a).cast).toBeGreaterThanOrEqual(0);
  });
});

describe("the page block and the book's place", () => {
  it("draws no edge for no pages, else a base plus up to the thickest edge", () => {
    expect(edgeThickness(0, W, DEFAULTS)).toBe(0);
    expect(edgeThickness(1, W, DEFAULTS)).toBeCloseTo(1.5 + W * 0.022);
    expect(edgeThickness(1, 100, DEFAULTS)).toBeCloseTo(1.5 + 3);
  });

  it("centres a closed book with its ground shadow (one page: a whole page, to the back)", () => {
    expect(bookPlacement(-0.5, W, "spread")).toEqual({ x: -200, groundLeft: W, groundRight: 0 });
    expect(bookPlacement(0.5, W, "spread")).toEqual({ x: 200, groundLeft: 0, groundRight: W });
    expect(bookPlacement(0, W, "spread")).toEqual({ x: 0, groundLeft: 0, groundRight: 0 });
    expect(bookPlacement(0, W, "single")).toEqual({ x: 0, groundLeft: 0, groundRight: 0 });
    // Closed on the back, one page: the board lies left of the spine, the ground under it.
    expect(bookPlacement(1, W, "single")).toEqual({ x: W, groundLeft: -W, groundRight: W });
  });
});

describe("the turn's end points", () => {
  it("rests on the outer edge and lands a page's width past the spine", () => {
    expect(cornerRest("bottom", size)).toEqual({ x: W, y: H });
    expect(cornerRest("top", size)).toEqual({ x: W, y: 0 });
    expect(cornerTurned("bottom", size)).toEqual(clampCorner({ x: -W, y: H }, "bottom", size));
  });
});

describe("foldShading", () => {
  /** The prototype's drawTurn anchors, as the reference. */
  const prototype = (pointer: Point, dir: Direction, spineX: number) => {
    const f = fold(pointer, "bottom", size);
    const toBook = (q: Point) => ({ x: spineX + dir * q.x, y: q.y });
    const frontLocal = (q: Point) => ({ x: dir > 0 ? q.x : W - q.x, y: q.y });
    const flapLocal = (q: Point) => ({ x: dir > 0 ? W - q.x : q.x, y: q.y });
    const reach = Math.min(W * 0.45, f.distance * 0.5);
    const Mb = toBook(f.mid);
    const nb = { x: dir * f.normal.x, y: f.normal.y };
    const Ml = frontLocal(f.mid);
    const nl = { x: dir > 0 ? -f.normal.x : f.normal.x, y: -f.normal.y };
    const Mf = flapLocal(f.mid);
    const nf = { x: dir > 0 ? -f.normal.x : f.normal.x, y: f.normal.y };
    const at = (x: number, y: number, n: Point, width: number) => ({
      x,
      y,
      angle: Math.atan2(n.y, n.x),
      width,
    });
    const cx = Mb.x - (dir > 0 ? spineX : 0);
    return {
      castWide: at(cx, Mb.y, nb, reach * 1.4),
      castNear: at(cx, Mb.y, nb, Math.max(8, reach * 0.18)),
      front: at(Ml.x, Ml.y, nl, reach * 0.9),
      flap: at(Mf.x, Mf.y, nf, Math.max(24, f.distance * 0.9)),
      flapEdge: at(Mf.x, Mf.y, nf, 3),
    };
  };

  it("matches the prototype's anchors, angles and widths, both directions", () => {
    for (const dir of [1, -1] as const) {
      for (const p of [
        { x: 120, y: 500 },
        { x: -200, y: 400 },
        { x: 350, y: 540 },
      ]) {
        const pointer = clampCorner(p, "bottom", size);
        expect(foldShading(fold(pointer, "bottom", size), dir, size, W)).toEqual(
          prototype(pointer, dir, W),
        );
      }
    }
  });
});

describe("boardGround", () => {
  const sq = 17;
  /** The shadow box's edges, as insets from the book's frame (negative = past it). */
  const box = (g: ReturnType<typeof boardGround>) => ({
    l: g.groundLeft + g.squareLeft,
    r: g.groundRight + g.squareRight,
  });

  it("covers a board's side only as far as the board (and its square) reaches over the table", () => {
    // The back board: closed (−180°) over the pages, nothing on its side; open (0°), all of it.
    expect(box(boardGround("back", -180, W, sq))).toEqual({ l: -sq, r: W });
    expect(box(boardGround("back", 0, W, sq)).r).toBeCloseTo(-sq, 6);
    // Upright, or still over the pages: nothing beside it.
    expect(box(boardGround("back", -90, W, sq)).r).toBeCloseTo(W, 6);
    expect(box(boardGround("back", -120, W, sq)).r).toBeCloseTo(W, 6);
    expect(box(boardGround("back", -45, W, sq)).r).toBeCloseTo(W - (W + sq) * Math.SQRT1_2, 6);
    // The front board, mirrored: closed at 0°, open at −180° on the left.
    expect(box(boardGround("front", 0, W, sq))).toEqual({ l: W, r: -sq });
    expect(box(boardGround("front", -180, W, sq)).l).toBeCloseTo(-sq, 6);
    expect(box(boardGround("front", -90, W, sq)).l).toBeCloseTo(W, 6);
  });

  it("ends every swing on the resting values exactly, written the way the CSS writes them", () => {
    // At rest: the ground's insets (bookPlacement), its box set out by the square except at a
    // closed spread's spine.
    const rest = {
      closedFront: { groundLeft: W, groundRight: 0, squareLeft: 0, squareRight: -sq },
      closedBack: { groundLeft: 0, groundRight: W, squareLeft: -sq, squareRight: 0 },
      open: { groundLeft: 0, groundRight: 0, squareLeft: -sq, squareRight: -sq },
    };
    for (const board of ["front", "back"] as const) {
      for (const open of [true, false]) {
        const closed = board === "front" ? rest.closedFront : rest.closedBack;
        const [from, to] = open ? [closed, rest.open] : [rest.open, closed];
        const start = boardGround(board, boardAngle(board, open, 0), W, sq);
        const end = boardGround(board, boardAngle(board, open, 1), W, sq);
        for (const k of ["groundLeft", "groundRight", "squareLeft", "squareRight"] as const) {
          expect(start[k], `${board} ${open} start ${k}`).toBeCloseTo(from[k], 6);
          expect(end[k], `${board} ${open} end ${k}`).toBeCloseTo(to[k], 6);
        }
      }
    }
  });
});

describe("boardGround on one page at a time", () => {
  const sq = 17;
  const g = (board: "front" | "back", deg: number) => boardGround(board, deg, W, sq, "single");

  it("covers the board's reach either side of the spine; page 1 stays under the front board", () => {
    // The back board lying right (its inside up): nothing but the board on the right.
    // The back board lying right (its inside up), the last page beside it on the left.
    expect(g("back", 0)).toEqual({
      groundLeft: -W,
      groundRight: 0,
      squareLeft: -0,
      squareRight: -sq,
    });
    // Upright: nothing on either side.
    expect(g("back", -90).groundRight).toBeCloseTo(W, 6);
    expect(g("back", -90).groundLeft).toBe(-W); // the last page stays
    // The front board upright: page 1 still covers the right.
    expect(g("front", -90).groundRight).toBe(0);
    expect(g("front", -135).groundLeft).toBeCloseTo(-W * Math.SQRT1_2, 6);
  });

  it("keeps the back board's square on the right all through the front board's swing", () => {
    for (const deg of [0, -30, -90, -150, -180]) expect(g("front", deg).squareRight).toBe(-sq);
  });

  it("ends every swing on the resting ground, singleGround's, key by key", () => {
    const rest = {
      closedFront: singleGround(null, "board", W, sq),
      insideFront: singleGround("board", "page", W, sq), // its inside | page 1
      insideBack: singleGround("page", "board", W, sq), // the last page | its inside
      closedBack: singleGround("board", null, W, sq),
    };
    const cases = [
      { board: "front", open: true, from: rest.closedFront, to: rest.insideFront },
      { board: "front", open: false, from: rest.insideFront, to: rest.closedFront },
      { board: "back", open: false, from: rest.insideBack, to: rest.closedBack },
      { board: "back", open: true, from: rest.closedBack, to: rest.insideBack },
    ] as const;
    for (const { board, open, from, to } of cases) {
      for (const [e, want] of [
        [0, from],
        [1, to],
      ] as const) {
        const got = boardGround(board, boardAngle(board, open, e), W, sq, "single");
        for (const k of ["groundLeft", "groundRight", "squareLeft", "squareRight"] as const) {
          expect(got[k], `${board} ${open} e=${e} ${k}`).toBeCloseTo(want[k], 6);
        }
      }
    }
  });

  it("mixes two grounds for a slide's frames, landing on each end exactly", () => {
    const a = singleGround("board", "page", W, sq);
    const b = singleGround(null, "page", W, sq);
    expect(mixGround(a, b, 0)).toEqual(a);
    expect(mixGround(a, b, 1)).toEqual(b);
    expect(mixGround(a, b, 0.5).groundLeft).toBeCloseTo(-W / 2, 6);
  });
});
