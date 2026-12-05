import { describe, expect, it } from "vitest";
import { DEFAULTS, withDefaults } from "./defaults";

describe("the defaults", () => {
  it("are the default feel, and can't be changed in place", () => {
    expect(DEFAULTS.turnMs).toBe(800);
    expect(DEFAULTS.boardMs).toBe(1150);
    expect(Object.isFrozen(DEFAULTS)).toBe(true);
  });

  it("take overrides, keeping the rest", () => {
    const timing = withDefaults({ turnMs: 700, flick: 0.3 });
    expect(timing.turnMs).toBe(700);
    expect(timing.flick).toBe(0.3);
    expect(timing.boardMs).toBe(1150);
    expect(Object.isFrozen(timing)).toBe(true);
    expect(withDefaults()).toEqual(DEFAULTS);
  });

  it("refuse a setting that doesn't exist, and a value below 0 or not a number", () => {
    expect(() => withDefaults({ turnSpeed: 1 } as never)).toThrow(TypeError);
    expect(() => withDefaults({ turnMs: -1 })).toThrow(RangeError);
    expect(() => withDefaults({ turnMs: Number.NaN })).toThrow(RangeError);
    expect(() => withDefaults({ turnMs: "fast" } as never)).toThrow(RangeError);
    expect(() => withDefaults({ toString: 1 } as never)).toThrow(TypeError);
    expect(() => withDefaults({ constructor: 1 } as never)).toThrow(TypeError);
    expect(() => withDefaults({ weight: 0 })).toThrow(RangeError);
    expect(() => withDefaults({ swipeSpan: 0 })).toThrow(RangeError);
    expect(() => withDefaults({ swipeSpan: 1.2 })).toThrow(RangeError);
    expect(() => withDefaults({ turnThreshold: 2 })).toThrow(RangeError);
    expect(withDefaults({ turnMs: 2000 }).turnMs).toBe(2000); // durations aren't shares
  });

  it("keep the default for an unset option (an optional prop passed through)", () => {
    expect(withDefaults({ turnMs: undefined }).turnMs).toBe(800);
  });
});
