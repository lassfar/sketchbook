import { describe, expect, it } from "vitest";
import { DEFAULTS } from "../core/defaults";
import {
  clampCorner,
  cornerRest,
  cornerTurned,
  fold,
  foldShading,
  reflect,
  turnAmount,
} from "../core/geometry";
import { grabStart, peekTarget, swipeCorner } from "../core/gesture";
import { cornerAt } from "../core/tween";
import type { Corner, Direction, Point, Size } from "../core/types";
import {
  boardStyle,
  edgeStyle,
  placeStyle,
  polygon,
  ringInsets,
  singleFlapOpacity,
  slideCoverOpacity,
  turnStyle,
} from "./styles";

const size = { width: 400, height: 563 };

describe("polygon", () => {
  it("writes a clip-path in pixels", () => {
    expect(
      polygon([
        { x: 0, y: 0 },
        { x: 1.234, y: 5 },
      ]),
    ).toBe("polygon(0.00px 0.00px,1.23px 5.00px)");
  });
});

describe("turnStyle", () => {
  it("at rest: the front whole, no flap and no shading", () => {
    const style = turnStyle(fold({ x: 400, y: 563 }, "bottom", size), 1, size, 400);
    expect(style.frontClip).toBe(
      polygon([
        { x: 0, y: 0 },
        { x: 400, y: 0 },
        { x: 400, y: 563 },
        { x: 0, y: 563 },
      ]),
    );
    expect(style.flap).toBeNull();
    expect(style.castWide).toBeNull();
  });

  it("mid-turn: clips, the flap's matrix, its shadow, and strips from the shading lines", () => {
    const f = fold(clampCorner({ x: 100, y: 400 }, "bottom", size), "bottom", size);
    const style = turnStyle(f, 1, size, 400);
    const { lift } = turnAmount(f, size);
    const lines = foldShading(f, 1, size, 400);
    expect(style.flap?.transform).toMatch(/^matrix\((-?[\d.]+,){5}-?[\d.]+\)$/);
    expect(style.flap?.shadow).toContain(`${(4 + 10 * lift).toFixed(1)}px`);
    expect(style.flap?.shadow).toContain("rgb(var(--sb-shade) / ");
    expect(style.castWide?.left).toBe(`${lines.castWide.x.toFixed(2)}px`);
    expect(style.castWide?.width).toBe(`${lines.castWide.width.toFixed(2)}px`);
    expect(style.frontShade?.transform).toBe(
      `translateY(-50%) rotate(${lines.front.angle.toFixed(4)}rad)`,
    );
  });

  it("on a left page, the flap's shadow falls the other way", () => {
    const f = fold(clampCorner({ x: 100, y: 400 }, "bottom", size), "bottom", size);
    const right = turnStyle(f, 1, size, 400).flap!.shadow;
    const left = turnStyle(f, -1, size, 400).flap!.shadow;
    expect(right.startsWith("drop-shadow(-")).toBe(true);
    expect(left.startsWith("drop-shadow(-")).toBe(false);
  });
});

describe("boardStyle", () => {
  it("darkest edge-on; its shadow on the right before 90°, on the left after, none at rest", () => {
    expect(boardStyle(0)).toEqual({
      transform: "rotateY(0.000deg)",
      tint: "0.000",
      castLeft: "0",
      castRight: "0.000",
    });
    expect(boardStyle(-90).tint).toBe("0.200");
    expect(Number(boardStyle(-45).castRight)).toBeCloseTo(0.55);
    expect(Number(boardStyle(-135).castLeft)).toBeCloseTo(0.55);
    expect(boardStyle(-135).castRight).toBe("0");
  });
});

describe("placeStyle and edgeStyle", () => {
  it("centres a closed book on its board, its ground shadow following", () => {
    expect(placeStyle(-0.5, 400, "spread")).toEqual({
      transform: "translateX(-200.00px)",
      groundLeft: "400.00px",
      groundRight: "0.00px",
    });
    expect(placeStyle(0.5, 400, "single").transform).toBe("translateX(200.00px)");
  });

  it("hides an empty side of the page block", () => {
    expect(edgeStyle(0, 400, DEFAULTS, 0)).toEqual({
      thick: "0.0px",
      opacity: "0",
      leaf: "2.00px",
    });
    expect(edgeStyle(1, 400, DEFAULTS)).toEqual({ thick: "10.3px", opacity: "1", leaf: "2.06px" });
  });

  it("draws one line per leaf while they fit 2 px apart, then as many as fit", () => {
    const px = (v: string) => parseFloat(v);
    // A 12-page book holds 6 leaves. One leaf on a side: one line, spaced the whole edge.
    const one = edgeStyle(1 / 6, 400, DEFAULTS, 1);
    expect(px(one.leaf)).toBeCloseTo(px(one.thick), 2);
    // Lines start every `leaf` px from the outer side: one per leaf, or as many as fit 2 px
    // apart, never a sliver at the far side.
    for (const [share, leaves] of [
      [2 / 6, 2],
      [4 / 6, 4],
      [1, 6],
      [1, 200],
    ] as const) {
      const e = edgeStyle(share, 400, DEFAULTS, leaves);
      const lines = Math.ceil(px(e.thick) / px(e.leaf));
      expect(lines, `${leaves} leaves`).toBe(Math.min(leaves, Math.floor(px(e.thick) / 2)));
      expect(px(e.leaf)).toBeGreaterThanOrEqual(2);
      expect((lines - 1) * px(e.leaf) + 1).toBeLessThanOrEqual(px(e.thick));
    }
  });
});

describe("singleFlapOpacity", () => {
  it("keeps the page whole through most of a turn and fades it out over the last quarter", () => {
    const at = (k: number) => {
      const rest = cornerRest("bottom", size);
      const turned = cornerTurned("bottom", size);
      const p = { x: rest.x + (turned.x - rest.x) * k, y: rest.y + (turned.y - rest.y) * k };
      return singleFlapOpacity(fold(p, "bottom", size), size);
    };
    expect(at(0.1)).toBe(1);
    expect(at(0.7)).toBe(1);
    expect(at(0.9)).toBeGreaterThan(0);
    expect(at(0.9)).toBeLessThan(1);
    expect(at(1)).toBe(0); // gone as the turn lands: no jump
    // Going back plays the same path the other way: it fades in from 0.
    expect(at(0.95)).toBeLessThan(at(0.85));
  });
});

describe("slideCoverOpacity", () => {
  it("leaving, fades as the cover nears the frame's edge and is gone just before rest", () => {
    expect(slideCoverOpacity(0, true)).toBe(1);
    expect(slideCoverOpacity(0.3, true)).toBe(1);
    expect(slideCoverOpacity(0.6, true)).toBeGreaterThan(0);
    expect(slideCoverOpacity(0.6, true)).toBeLessThan(1);
    expect(slideCoverOpacity(0.85, true)).toBe(0);
    expect(slideCoverOpacity(1, true)).toBe(0);
  });

  it("coming back, is whole well before it settles", () => {
    expect(slideCoverOpacity(0, false)).toBe(0);
    expect(slideCoverOpacity(0.15, false)).toBe(0);
    expect(slideCoverOpacity(0.7, false)).toBe(1);
    expect(slideCoverOpacity(1, false)).toBe(1);
  });
});

describe("ringInsets", () => {
  it("rings the ground's box 4 px outside it, as the CSS does at rest", () => {
    // One page, closed on the back: the box from −pw − sq to 0 (insets −pw − sq | pw).
    const g = { groundLeft: -400, groundRight: 400, squareLeft: -17, squareRight: 0 };
    expect(ringInsets(g)).toEqual(["-421.00px", "396.00px"]);
  });
});

/**
 * How 0.1.0 draws every turn, pinned: the front's clip, the flap's clip, matrix, shadow and
 * shading, and the cast shadows, over a rest, a peek, a hold, a clicked turn, a swipe and deep
 * drags, for both corners and directions, two spine places and two page shapes. A fix must keep
 * all of it byte for byte. Each group is hashed (FNV-1a) to keep this file short.
 */
describe("turnStyle, as 0.1.0 draws it", () => {
  const hash = (text: string) => {
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
    return `${(h >>> 0).toString(16).padStart(8, "0")}:${text.length}`;
  };

  /** The corner's places a turn goes through, clamped as the component clamps them. */
  const places = (corner: Corner, size: Size): Point[] => {
    const rest = cornerRest(corner, size);
    const turned = cornerTurned(corner, size);
    const path = { corner, size, lift: DEFAULTS.turnLift * size.height };
    const { width: w, height: h } = size;
    return [
      rest,
      peekTarget(corner, size, DEFAULTS),
      grabStart(corner, size, DEFAULTS),
      ...Array.from({ length: 11 }, (_, i) => cornerAt(i / 10, rest, turned, path)),
      ...[0.25, 0.5, 0.75].map((a) => swipeCorner(a, rest, turned, path)),
      ...[
        { x: 0, y: h + w },
        { x: -0.75 * w, y: 1.5 * h },
        { x: 0.5 * w, y: -h },
        { x: -w, y: -0.5 * h },
      ].map((p) => clampCorner(p, corner, size)),
    ];
  };

  const drawn = (corner: Corner, dir: Direction, size: Size, spineX: number) =>
    hash(
      JSON.stringify(
        places(corner, size).map((p) => {
          const s = turnStyle(fold(p, corner, size), dir, size, spineX);
          const flap = s.flap && {
            clip: s.flap.clip,
            transform: s.flap.transform,
            shadow: s.flap.shadow,
            shade: s.flap.shade,
            edge: s.flap.edge,
          };
          return [s.frontClip, flap, s.castWide, s.castNear, s.frontShade];
        }),
      ),
    );

  const portrait = { width: 400, height: 563 };
  const wide = { width: 600, height: 300 };

  it("a portrait page", () => {
    expect([
      drawn("bottom", 1, portrait, 400),
      drawn("bottom", -1, portrait, 400),
      drawn("top", 1, portrait, 400),
      drawn("top", -1, portrait, 400),
      drawn("bottom", 1, portrait, 0),
      drawn("bottom", -1, portrait, 0),
      drawn("top", 1, portrait, 0),
      drawn("top", -1, portrait, 0),
    ]).toMatchInlineSnapshot(`
      [
        "8d115af4:30286",
        "9afada3a:30384",
        "87a2ae1b:30187",
        "1b51721d:30287",
        "9f38a0a0:30288",
        "ca4c1400:30422",
        "ab6dddf2:30192",
        "5b413f7b:30338",
      ]
    `);
  });

  it("a wide page", () => {
    expect([
      drawn("bottom", 1, wide, 600),
      drawn("bottom", -1, wide, 600),
      drawn("top", 1, wide, 600),
      drawn("top", -1, wide, 600),
      drawn("bottom", 1, wide, 0),
      drawn("bottom", -1, wide, 0),
      drawn("top", 1, wide, 0),
      drawn("top", -1, wide, 0),
    ]).toMatchInlineSnapshot(`
      [
        "7c64d16f:30281",
        "eab62a7e:30389",
        "04b6ceba:30201",
        "88e3ca2d:30333",
        "4461d1ea:30286",
        "9772cf0b:30429",
        "71de18e8:30203",
        "dbb8d6fd:30377",
      ]
    `);
  });
});

describe("turnStyle's below: how far the paper you see reaches below the page", () => {
  const lifts = [0, 0.2, 0.5, 1];
  const ratios = [0.5, 0.71, 1, 2];
  const corners: Corner[] = ["bottom", "top"];
  const sizeOf = (ratio: number): Size => ({ width: Math.round(400 * ratio), height: 400 });

  /** The paper you see, where it's drawn: the flap's points, reflected across the fold. */
  const seen = (p: Point, corner: Corner, size: Size) => {
    const f = fold(p, corner, size);
    return f.flap.map((q) => reflect(f, q));
  };
  /** How far below the page the flap's box must reach: none while the paper stays on it. */
  const depthAt = (p: Point, corner: Corner, size: Size) =>
    Math.max(0, turnStyle(fold(p, corner, size), 1, size, size.width).flap?.below ?? 0);

  it("is 0 for a peek and a hold, and for turns by the bottom corner (a click, a key, a swipe)", () => {
    for (const ratio of ratios) {
      const size = sizeOf(ratio);
      for (const turnLift of lifts) {
        const settings = { ...DEFAULTS, turnLift };
        const rest = cornerRest("bottom", size);
        const turned = cornerTurned("bottom", size);
        const path = { corner: "bottom" as const, size, lift: turnLift * size.height };
        const turns = [
          ...Array.from({ length: 101 }, (_, i) => cornerAt(i / 100, rest, turned, path)),
          ...Array.from({ length: 101 }, (_, i) => cornerAt(i / 100, turned, rest, path)),
          ...Array.from({ length: 101 }, (_, i) => swipeCorner(i / 100, rest, turned, path)),
        ];
        for (const p of turns) {
          expect(depthAt(p, "bottom", size), `${ratio} ${turnLift}`).toBeLessThan(1e-9);
        }
        for (const corner of corners) {
          for (const p of [peekTarget(corner, size, settings), grabStart(corner, size, settings)]) {
            expect(depthAt(p, corner, size), `${corner} ${ratio} ${turnLift}`).toBeLessThan(1e-9);
          }
        }
      }
    }
  });

  it("reaches below while a tap on a top corner swings it down, as far as the paper goes", () => {
    const size = sizeOf(0.71);
    const turned = cornerTurned("top", size);
    const path = { corner: "top" as const, size, lift: DEFAULTS.turnLift * size.height };
    const from = grabStart("top", size, DEFAULTS);
    const depths = Array.from({ length: 101 }, (_, i) => {
      const p = cornerAt(i / 100, from, turned, path);
      const lowest = Math.max(...seen(p, "top", size).map((q) => q.y));
      const depth = depthAt(p, "top", size);
      expect(depth).toBeCloseTo(Math.max(0, lowest - size.height), 9);
      return depth;
    });
    expect(depths[0]).toBeLessThan(1e-9);
    expect(depths.at(-1)).toBeLessThan(1e-9);
    expect(Math.max(...depths)).toBeGreaterThan(1);
  });

  it("follows a corner dragged past the page's edge, never deeper than its diagonal", () => {
    for (const ratio of ratios) {
      const size = sizeOf(ratio);
      const { width: w, height: h } = size;
      for (const corner of corners) {
        for (const pointer of [
          { x: 0, y: h + w },
          { x: -0.75 * w, y: 1.5 * h },
          { x: 0.5 * w, y: 2 * h },
        ]) {
          const p = clampCorner(pointer, corner, size);
          const lowest = Math.max(...seen(p, corner, size).map((q) => q.y));
          expect(depthAt(p, corner, size)).toBeCloseTo(Math.max(0, lowest - h), 9);
          expect(depthAt(p, corner, size)).toBeLessThanOrEqual(Math.hypot(w, h) - h + 1e-9);
        }
      }
    }
  });

  it("never rises a page width above the page: the flap's box starts there", () => {
    let seed = 27;
    const random = () => ((seed = Math.imul(seed, 48271) % 0x7fffffff) & 0x7fffffff) / 0x7fffffff;
    for (const ratio of ratios) {
      const size = sizeOf(ratio);
      const { width: w, height: h } = size;
      for (const corner of corners) {
        for (let i = 0; i < 2000; i++) {
          const pointer = { x: (random() * 4 - 2.5) * w, y: (random() * 4 - 1.5) * h };
          const p = clampCorner(pointer, corner, size);
          const highest = Math.min(...seen(p, corner, size).map((q) => q.y));
          expect(highest, `${corner} ${ratio}`).toBeGreaterThan(-w);
          expect(depthAt(p, corner, size)).toBeLessThanOrEqual(Math.hypot(w, h) - h + 1e-9);
        }
      }
    }
  });
  it("is never below the page while a bottom corner stays above the page's edge", () => {
    let seed = 125;
    const random = () => ((seed = Math.imul(seed, 48271) % 0x7fffffff) & 0x7fffffff) / 0x7fffffff;
    for (const ratio of ratios) {
      const size = sizeOf(ratio);
      const { width: w, height: h } = size;
      for (let i = 0; i < 2000; i++) {
        const p = clampCorner(
          { x: (random() * 3 - 2) * w, y: random() * 2 * h - h },
          "bottom",
          size,
        );
        if (p.y > h) continue;
        expect(depthAt(p, "bottom", size), `${ratio} ${p.x} ${p.y}`).toBeLessThan(1e-9);
      }
    }
  });

  it("matches the paper as it's drawn: the clip's points through the transform", () => {
    const numbers = (css: string) => [...css.matchAll(/-?\d+(?:\.\d+)?/g)].map((m) => Number(m[0]));
    for (const ratio of ratios) {
      const size = sizeOf(ratio);
      const { width: w, height: h } = size;
      for (const corner of corners) {
        for (const pointer of [
          { x: 0, y: h + w },
          { x: -0.75 * w, y: 1.5 * h },
          { x: 0.3 * w, y: 0.5 * h },
          { x: -0.5 * w, y: -0.2 * h },
        ]) {
          const p = clampCorner(pointer, corner, size);
          for (const dir of [1, -1] as const) {
            for (const spineX of [w, 0]) {
              const flap = turnStyle(fold(p, corner, size), dir, size, spineX).flap!;
              const [, b, , d, , f] = numbers(flap.transform);
              const clip = numbers(flap.clip);
              let lowest = -Infinity;
              for (let k = 0; k < clip.length; k += 2) {
                lowest = Math.max(lowest, b! * clip[k]! + d! * clip[k + 1]! + f!);
              }
              expect(flap.below, `${corner} ${ratio} ${dir} ${spineX}`).toBeCloseTo(lowest - h, 1);
            }
          }
        }
      }
    }
  });
});
