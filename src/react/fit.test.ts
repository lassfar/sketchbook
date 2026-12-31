import { describe, expect, it } from "vitest";
import { DEFAULTS } from "../core/defaults";
import { boardSquare, fitBook, LIFT_ROOM, steadyBox, type FitOptions } from "./fit";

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
  type Box = typeof wide;
  /** The box to fit once `box` comes at `at`, after `before` and `last`, at a pixel ratio. */
  const steady = (
    [before, beforeAt]: [Box, number],
    [last, lastAt]: [Box, number],
    [box, at]: [Box, number],
    ratio = 1,
  ) => {
    const { width, height } = steadyBox(
      { ...before, at: beforeAt },
      { ...last, at: lastAt },
      { ...box, at },
      ratio,
    );
    return { width, height };
  };

  it("passes a first measure and a real resize through", () => {
    const first = { ...wide, at: 0 };
    expect(steadyBox(undefined, undefined, first, 1)).toBe(first);
    expect(steadyBox(undefined, first, { ...first, at: 16 }, 1)).toEqual({ ...first, at: 16 });
    const other = { width: 800, height: 700 };
    expect(steady([wide, 0], [narrow, 16], [other, 32])).toEqual(other);
  });

  it("ends a scrollbar loop: a flip back within a split second keeps the narrower box", () => {
    // Wide → a scrollbar narrows it → it widens again, a frame apart: stay narrow.
    expect(steady([wide, 0], [narrow, 16], [wide, 32])).toEqual(narrow);
    // And the other way round.
    expect(steady([narrow, 0], [wide, 16], [narrow, 32])).toEqual(narrow);
  });

  it("treats a slow return as a resize (a sidebar opened, then closed)", () => {
    expect(steady([wide, 0], [narrow, 400], [wide, 900])).toEqual(wide);
  });

  it("treats a flip wider than a scrollbar as a resize, however quick, at any zoom", () => {
    const small = { width: 600, height: 700 };
    for (const ratio of [0.25, 0.5, 1, 2]) {
      expect(steady([wide, 0], [small, 16], [wide, 32], ratio)).toEqual(wide);
      expect(steady([small, 0], [wide, 16], [small, 32], ratio)).toEqual(small);
    }
  });

  it("knows a scrollbar zoomed out, wider in the page's pixels, on any screen", () => {
    // 17 px at 100 %, more down to 25 %; the pixel ratio is the screen's times the zoom.
    for (const screen of [1, 1.5, 2, 3])
      for (const zoom of [1, 0.5, 1 / 3, 0.25]) {
        const barred = { width: 950 - Math.round(17 / zoom), height: 700 };
        expect(steady([wide, 0], [barred, 16], [wide, 32], screen * zoom)).toEqual(barred);
      }
    // Not zoomed, 60 px are no scrollbar, on a dense screen too.
    const sidebar = { width: 890, height: 700 };
    for (const ratio of [1, 2, 3])
      expect(steady([wide, 0], [sidebar, 16], [wide, 32], ratio)).toEqual(wide);
  });

  it("leaves a repeated measure as it is", () => {
    expect(steady([narrow, 0], [wide, 16], [wide, 32])).toEqual(wide);
    expect(steady([wide, 0], [wide, 16], [wide, 32])).toEqual(wide);
  });
});
