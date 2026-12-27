import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createBook } from "../core/book";
import type { Direction, Move } from "../core/types";
import type { Player } from "./player";
import { keepPosition, navigation, startAt, stateOf } from "./stage";

/** Moves planned from `at` in a book of 8 pages, and an element as the keyboard sees it. */
const setup = (at = 1, flip: Direction = 1) => {
  const book = createBook({ pageCount: 8, layout: "spread" });
  const planned: (readonly Move[])[] = [];
  const player = {
    at,
    run: (plan: (at: number) => readonly Move[]) => {
      planned.push(plan(at));
      return Promise.resolve(true);
    },
  } as Player;
  const nav = navigation(
    () => player,
    () => book,
    () => false,
    () => flip,
  );
  return { book, planned, ...nav };
};

/** An element whose `closest` finds a widget with its own keys, or nothing. */
class FakeElement {
  constructor(private readonly widget: boolean) {}
  closest() {
    return this.widget ? this : null;
  }
}

const press = (key: string, target: FakeElement, init: Partial<KeyboardEvent> = {}) =>
  ({ key, target, preventDefault: vi.fn(), ...init }) as unknown as KeyboardEvent;

describe("the keyboard", () => {
  beforeEach(() => void vi.stubGlobal("Element", FakeElement));
  afterEach(() => void vi.unstubAllGlobals());

  it("plays the book's keys, and takes them from the page around it", () => {
    const { keyDown, planned } = setup();
    const root = new FakeElement(false);
    for (const key of ["ArrowRight", "ArrowLeft", "Home", "End"]) {
      const event = press(key, root);
      keyDown(event, root as unknown as Element);
      expect(event.preventDefault, key).toHaveBeenCalledOnce();
    }
    expect(planned.map((moves) => moves.at(-1)?.to)).toEqual([2, 0, undefined, 5]);
  });

  it("swaps the arrows in a right-to-left book, not Home and End", () => {
    const { keyDown, planned } = setup(1, -1);
    const root = new FakeElement(false);
    for (const key of ["ArrowRight", "ArrowLeft", "Home", "End"]) {
      keyDown(press(key, root), root as unknown as Element);
    }
    expect(planned.map((moves) => moves.at(-1)?.to)).toEqual([0, 2, undefined, 5]);
  });

  it("leaves other keys, modified ones and those already handled", () => {
    const { keyDown, planned } = setup();
    const root = new FakeElement(false);
    for (const event of [
      press("a", root),
      press("ArrowRight", root, { altKey: true }),
      press("ArrowRight", root, { shiftKey: true }),
      press("ArrowRight", root, { defaultPrevented: true }),
    ]) {
      keyDown(event, root as unknown as Element);
      expect(event.preventDefault).not.toHaveBeenCalled();
    }
    expect(planned).toEqual([]);
  });

  it("leaves a widget's keys inside a page, but plays on a book that sits in a widget", () => {
    const { keyDown, planned } = setup();
    const inToolbar = new FakeElement(true);
    keyDown(press("ArrowRight", new FakeElement(true)), inToolbar as unknown as Element);
    expect(planned).toHaveLength(0);
    keyDown(press("ArrowRight", inToolbar), inToolbar as unknown as Element);
    expect(planned).toHaveLength(1);
  });
});

describe("the moves", () => {
  it("rejects a page the book doesn't have, before anything plays", async () => {
    const { moves, planned } = setup();
    await expect(moves.goToPage(8)).rejects.toThrow(RangeError);
    expect(planned).toEqual([]);
  });

  it("resolves false without a player", async () => {
    const { moves } = navigation(
      () => null,
      () => createBook({ pageCount: 2, layout: "single" }),
      () => false,
      () => 1,
    );
    await expect(moves.next()).resolves.toBe(false);
  });
});

describe("the place", () => {
  const spread = (pageCount: number) => createBook({ pageCount, layout: "spread" });

  it("opens on the nearest page to an index past either end", () => {
    const book = spread(8);
    expect(startAt(book, -3)).toBe(startAt(book, 0));
    expect(startAt(book, 99)).toBe(startAt(book, 7));
    expect(startAt(book, "back")).toBe(book.closedBack);
    expect(startAt(spread(0), 4)).toBe(0);
  });

  it("is kept when pages come and go: closed stays closed, open stays open", () => {
    const [long, short] = [spread(8), spread(2)];
    expect(keepPosition(long, long.closedBack, short)).toBe(short.closedBack);
    expect(keepPosition(long, long.lastOpen, short)).toBe(short.lastOpen);
    expect(stateOf(short, keepPosition(long, 0, short)).closed).toBe("front");
  });
});
