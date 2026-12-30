import { describe, expect, it } from "vitest";
import { DEFAULTS } from "../core/defaults";
import { boardSquare, fitBook, LIFT_ROOM, steadyBox, type FitOptions, type Measures } from "./fit";

const options: FitOptions = {
  layout: "auto",
  singleBelow: 720,
  fit: "width",
  pageRatio: 0.71,
  maxPageWidth: 520,
  maxHeight: Infinity,
  edges: DEFAULTS,
};

/** The book's outer width: its pages, then the square and the focus ring (6 px) on each side. */
const outerWidth = (pageWidth: number, pages: number) =>
  pages * pageWidth + 2 * (boardSquare({ width: pageWidth, height: 1 }, DEFAULTS).x + 6);

describe("fitBook", () => {
  it("lays two pages side by side from 720 px, one page below", () => {
    expect(fitBook({ width: 720, height: 0 }, options).layout).toBe("spread");
    expect(fitBook({ width: 719, height: 0 }, options).layout).toBe("single");
    expect(fitBook({ width: 300, height: 0 }, { ...options, layout: "spread" }).layout).toBe(
      "spread",
    );
  });

  it("fits the width by default, keeping room for the boards and the ring on both sides", () => {
    for (const width of [800, 1000]) {
      const { page } = fitBook({ width, height: 0 }, options);
      expect(outerWidth(page.width, 2)).toBeLessThanOrEqual(width);
      expect(outerWidth(page.width + 1, 2)).toBeGreaterThan(width);
      expect(page.height).toBe(Math.floor(page.width / 0.71));
    }
  });

  it("on a phone, one page with its square inside the screen (390 px)", () => {
    const { layout, page } = fitBook({ width: 390, height: 0 }, options);
    expect(layout).toBe("single");
    expect(outerWidth(page.width, 1)).toBeLessThanOrEqual(390);
    expect(outerWidth(page.width + 1, 1)).toBeGreaterThan(390);
  });

  it("never grows past the largest page", () => {
    expect(fitBook({ width: 3000, height: 0 }, options).page.width).toBe(520);
  });

  it("with contain, fits the box's height too: the boards' square and the ring above and below", () => {
    for (const height of [500, 200]) {
      const { page } = fitBook({ width: 1400, height }, { ...options, fit: "contain" });
      const { y } = boardSquare(page, DEFAULTS);
      expect(page.height + 2 * (y + 6 + LIFT_ROOM * page.height)).toBeLessThanOrEqual(height + 1.5);
      expect(page.height).toBeGreaterThan(height - 2 * (y + 6 + LIFT_ROOM * page.height) - 3);
    }
  });

  it("never taller than its cap (the viewport): the page narrows to fit", () => {
    const capped = fitBook({ width: 1400, height: 0 }, { ...options, maxHeight: 600 });
    const { y } = boardSquare(capped.page, DEFAULTS);
    expect(capped.page.height + 2 * (y + 6 + LIFT_ROOM * capped.page.height)).toBeLessThanOrEqual(
      600 + 1.5,
    );
    expect(capped.page.width).toBeLessThan(520);
    // The smaller of a contained box and the cap wins.
    const both = fitBook(
      { width: 1400, height: 400 },
      { ...options, fit: "contain", maxHeight: 600 },
    );
    expect(both.page.height).toBeLessThan(400);
    // A tall enough cap changes nothing.
    expect(fitBook({ width: 800, height: 0 }, { ...options, maxHeight: 5000 }).page).toEqual(
      fitBook({ width: 800, height: 0 }, options).page,
    );
  });

  it("sizes the boards' square from the whole page block: the same all through the book", () => {
    const page = { width: 400, height: 563 };
    expect(boardSquare(page, DEFAULTS).x).toBeCloseTo(
      DEFAULTS.edgeBase + Math.max(DEFAULTS.edgeMin, 400 * DEFAULTS.edgeRatio) + 5,
    );
    expect(boardSquare(page, DEFAULTS).y).toBeCloseTo(563 * 0.008);
    expect(boardSquare({ width: 100, height: 140 }, DEFAULTS).y).toBe(4);
    expect(boardSquare({ width: 0, height: 0 }, DEFAULTS)).toEqual({ x: 0, y: 0 });
  });

  it("gives a page of 0 for an empty box", () => {
    expect(fitBook({ width: 0, height: 0 }, options).page).toEqual({ width: 0, height: 0 });
    expect(fitBook({ width: 900, height: 0 }, { ...options, fit: "contain" }).page).toEqual({
      width: 0,
      height: 0,
    });
  });
});

describe("steadyBox", () => {
  const wide = { width: 950, height: 700 };
  const narrow = { width: 935, height: 700 };
  const after = (last: typeof wide, lastAt: number, before: typeof wide, beforeAt: number) =>
    ({ last, lastAt, before, beforeAt }) satisfies Measures;

  it("passes a first measure and a real resize through", () => {
    expect(steadyBox({ last: null, lastAt: 0, before: null, beforeAt: 0 }, wide, 0)).toBe(wide);
    const other = { width: 800, height: 700 };
    expect(steadyBox(after(narrow, 16, wide, 0), other, 32)).toBe(other);
  });

  it("ends a scrollbar loop: a flip back within a split second keeps the narrower box", () => {
    // Wide → a scrollbar narrows it → it widens again, a frame apart: stay narrow.
    expect(steadyBox(after(narrow, 16, wide, 0), wide, 32)).toBe(narrow);
    // And the other way round.
    expect(steadyBox(after(wide, 16, narrow, 0), narrow, 32)).toBe(narrow);
  });

  it("treats a slow return as a resize (a sidebar opened, then closed)", () => {
    expect(steadyBox(after(narrow, 400, wide, 0), wide, 900)).toBe(wide);
  });

  it("treats a flip wider than a scrollbar as a resize, however quick", () => {
    const small = { width: 600, height: 700 };
    expect(steadyBox(after(small, 16, wide, 0), wide, 32)).toBe(wide);
    expect(steadyBox(after(wide, 16, small, 0), small, 32)).toBe(small);
  });

  it("leaves a repeated measure as it is", () => {
    expect(steadyBox(after(wide, 16, narrow, 0), wide, 32)).toBe(wide);
  });
});
