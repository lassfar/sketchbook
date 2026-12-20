import { describe, expect, it } from "vitest";
import { createBook, pageEdges, turnAt, type Book } from "../../core/src/book";
import type { Direction } from "../../core/src/types";
import {
  boardSides,
  edgeLeaves,
  edgesInTurn,
  facesPosition,
  mountedFaces,
  singleRest,
  type MountedFace,
} from "./faces";

const spread = createBook({ pageCount: 7, layout: "spread" });
const single = createBook({ pageCount: 7, layout: "single" });

const byPlace = (faces: MountedFace[]) =>
  Object.fromEntries(faces.map((f) => [f.place, `${f.key}:${f.side}`]));

/** Every turn of a book, both ways: the keys in play during it and after it lands. */
const turns = (book: Book) =>
  Array.from({ length: book.closedBack + 1 }, (_, at) => at).flatMap((at) =>
    ([1, -1] as Direction[]).flatMap((dir) => {
      const turn = turnAt(book, at, dir);
      return turn ? [{ at, dir, turn, to: at + dir }] : [];
    }),
  );

describe("mountedFaces", () => {
  it("mounts the open pages only; none for a board's inside", () => {
    expect(byPlace(mountedFaces(spread, 0, null))).toEqual({ right: "p0:right" });
    expect(byPlace(mountedFaces(spread, 1, null))).toEqual({ right: "p0:right" });
    expect(byPlace(mountedFaces(spread, 2, null))).toEqual({
      left: "p1:left",
      right: "p2:right",
    });
    // 7 pages: a blank page before the back board.
    expect(byPlace(mountedFaces(spread, 4, null))).toEqual({
      left: "p5:left",
      right: "p6:right",
    });
    expect(byPlace(mountedFaces(spread, 5, null))).toEqual({ left: "blank:left" });
    expect(mountedFaces(spread, 6, null)).toEqual([]);
    expect(byPlace(mountedFaces(single, 4, null))).toEqual({ right: "p2:right" });
    // On the inside front board, page 1 lies on the right (outside a phone's frame); no face
    // for the board, which draws its own inside.
    expect(byPlace(mountedFaces(single, 1, null))).toEqual({ right: "p0:right" });
  });

  it("keeps the reading order in a turn, both ways: the left side, the right side, the back", () => {
    const places = (dir: Direction) =>
      mountedFaces(spread, 3, turnAt(spread, 3, dir)).map((f) => f.place);
    expect(places(1)).toEqual(["left", "right", "front", "flap"]);
    expect(places(-1)).toEqual(["left", "front", "right", "flap"]);
  });

  it("lays a turn over the slot it uncovers, its back on the other side", () => {
    expect(byPlace(mountedFaces(spread, 2, turnAt(spread, 2, 1)))).toEqual({
      left: "p1:left",
      right: "p4:right",
      front: "p2:right",
      flap: "p3:left",
    });
    expect(byPlace(mountedFaces(spread, 2, turnAt(spread, 2, -1)))).toEqual({
      right: "p2:right",
      front: "p1:left",
      flap: "p0:right",
    });
    // On a phone, the paper's back is blank; going back, the previous page returns.
    expect(byPlace(mountedFaces(single, 4, turnAt(single, 4, 1)))).toEqual({
      right: "p3:right",
      front: "p2:right",
      flap: "back:left",
    });
    expect(byPlace(mountedFaces(single, 4, turnAt(single, 4, -1)))).toEqual({
      right: "p2:right",
      front: "p1:right",
      flap: "back:left",
    });
  });

  it("never mounts a face twice, and every face that stays keeps its key (no remount)", () => {
    for (const book of [spread, single, createBook({ pageCount: 8, layout: "spread" })]) {
      for (const { at, turn, to } of turns(book)) {
        const during = mountedFaces(book, at, turn);
        const keys = during.map((f) => f.key);
        expect(new Set(keys).size).toBe(keys.length);
        // What lies open after the turn was already mounted during it.
        for (const after of mountedFaces(book, to, null)) expect(keys).toContain(after.key);
      }
    }
  });
});

describe("boardSides", () => {
  it("shows the covers closed, their insides on the first and last spreads", () => {
    expect(boardSides(spread, 0)).toEqual({
      frontOutside: true,
      frontInside: false,
      backInside: false,
      backOutside: false,
    });
    expect(boardSides(spread, 1).frontInside).toBe(true);
    expect(boardSides(spread, 2).frontInside).toBe(false);
    expect(boardSides(spread, spread.lastOpen).backInside).toBe(true);
    expect(boardSides(spread, spread.closedBack).backOutside).toBe(true);
  });

  it("on one page at a time: the front's inside before page 1, the back's after the last", () => {
    expect(boardSides(single, 1).frontInside).toBe(true); // alone in the frame
    expect(boardSides(single, 2).frontInside).toBe(false);
    expect(boardSides(single, single.lastOpen).backInside).toBe(true);
    expect(boardSides(single, single.lastOpen - 1).backInside).toBe(false); // the last page
    expect(boardSides(single, single.closedBack).backOutside).toBe(true);
  });

  it("turns the last page away onto the back board's inside, mounting no face for the board", () => {
    const at = single.lastOpen - 1; // the last page
    const turn = turnAt(single, at, 1)!;
    expect(turn.under).toEqual({ kind: "board", board: "back" });
    expect(byPlace(mountedFaces(single, at, turn))).toEqual({
      front: `p${single.pageCount - 1}:right`,
      flap: `p${single.pageCount - 1}b:left`, // its own back: it lands beside the board, shown
    });
    // On the inside back board the last page lies on the left; no face for the board.
    expect(byPlace(mountedFaces(single, single.lastOpen, null))).toEqual({
      left: `p${single.pageCount - 1}:left`,
    });
    // Turning back, the last page leaves its slot as the turn's front (not mounted twice).
    const back = turnAt(single, single.lastOpen, -1)!;
    expect(byPlace(mountedFaces(single, single.lastOpen, back))).toEqual({
      front: `p${single.pageCount - 1}:right`,
      flap: `p${single.pageCount - 1}b:left`,
    });
  });
});

describe("edgesInTurn", () => {
  const last = spread.closedBack - 1; // the last spread's position, before the back board

  it("drops the edge beside the inside back board as the last page lifts", () => {
    // The last spread: one page still on the right, the inside back board under it.
    const { at, turn } = turns(spread).find((t) => t.dir === 1 && t.to === last)!;
    expect(pageEdges(spread, at).right).toBeGreaterThan(0);
    expect(edgesInTurn(spread, at, turn).right).toBe(0);
    // The left keeps its edge until the page lands on it.
    expect(edgesInTurn(spread, at, turn).left).toBe(pageEdges(spread, at).left);
  });

  it("drops the edge beside the inside front board as the first page turns back", () => {
    const at = 2; // pages 1–2 open, the first page alone on the left
    expect(pageEdges(spread, at).left).toBeGreaterThan(0);
    const turn = turnAt(spread, at, -1)!;
    expect(edgesInTurn(spread, at, turn).left).toBe(0);
    expect(edgesInTurn(spread, at, turn).right).toBe(pageEdges(spread, at).right);
  });

  it("never shows more paper than at either end of the turn", () => {
    for (const book of [spread, single]) {
      for (const { at, turn } of turns(book)) {
        const to = at + (turn.reverse ? -1 : turn.dir);
        const e = edgesInTurn(book, at, turn);
        const a = pageEdges(book, Math.min(at, book.closedBack));
        const b = pageEdges(book, Math.min(to, book.closedBack));
        expect(e.left).toBe(Math.min(a.left, b.left));
        expect(e.right).toBe(Math.min(a.right, b.right));
      }
    }
  });
});

describe("edgeLeaves", () => {
  const book = createBook({ pageCount: 12, layout: "spread" }); // 6 leaves
  const phone = createBook({ pageCount: 12, layout: "single" });
  /** The leaves each side's edge shows at `at`, at rest. */
  const count = (b: Book, at: number) => {
    const e = pageEdges(b, at);
    const closed = at === 0 || at === b.closedBack;
    return [edgeLeaves(b, e.left, closed).leaves, edgeLeaves(b, e.right, closed).leaves];
  };

  it("shows the leaves under the open pages, never the page's own leaf", () => {
    expect(count(book, 1)).toEqual([0, 5]); // the inside cover; the first page over 5 leaves
    expect(count(book, 2)).toEqual([0, 4]); // one leaf turned: no edge under it on the left
    expect(count(book, 3)).toEqual([1, 3]);
    expect(count(book, book.closedBack - 1)).toEqual([5, 0]); // the last page: none on the right
  });

  it("shows the whole block of a closed book", () => {
    expect(count(book, 0)).toEqual([0, 6]);
    expect(count(book, book.closedBack)).toEqual([6, 0]);
  });

  it("on one page at a time, counts the pages under the one showing", () => {
    expect(count(phone, 1)).toEqual([0, 11]);
    expect(count(phone, phone.closedBack - 1)).toEqual([11, 0]); // the last page's stack, left
  });

  it("gives the share its leaves stand for", () => {
    const e = edgeLeaves(book, pageEdges(book, 1).right, false);
    expect(e.share).toBeCloseTo(5 / 6, 6);
    expect(edgeLeaves(book, pageEdges(book, 2).left, false)).toEqual({ share: 0, leaves: 0 });
  });
});

describe("facesPosition", () => {
  it("mounts the pages a board opens to, while it swings a closed book open", () => {
    const back = spread.closedBack;
    expect(facesPosition(spread, back, back - 1)).toBe(back - 1); // the last page, before it clears
    expect(byPlace(mountedFaces(spread, facesPosition(spread, back, back - 1), null))).toEqual(
      byPlace(mountedFaces(spread, back - 1, null)),
    );
    expect(facesPosition(spread, 0, 1)).toBe(1);
  });

  it("keeps the pages where the book is otherwise: closing, or no swing", () => {
    expect(facesPosition(spread, 1, 0)).toBe(1);
    expect(facesPosition(spread, spread.closedBack - 1, spread.closedBack)).toBe(
      spread.closedBack - 1,
    );
    expect(facesPosition(spread, 3, null)).toBe(3);
  });
});

describe("singleRest", () => {
  it("names what lies either side of the spine at rest, one page at a time", () => {
    expect(singleRest(single, 0)).toEqual({ left: null, right: "board" }); // the closed front board
    expect(singleRest(single, 1)).toEqual({ left: "board", right: "page" }); // its inside | page 1
    expect(singleRest(single, 2)).toEqual({ left: null, right: "page" });
    expect(singleRest(single, single.lastOpen)).toEqual({ left: "page", right: "board" });
    expect(singleRest(single, single.closedBack)).toEqual({ left: "board", right: null });
    const empty = createBook({ pageCount: 0, layout: "single" });
    expect(singleRest(empty, 1)).toEqual({ left: "board", right: "board" }); // both insides: the back board lies open on the right
  });
});
