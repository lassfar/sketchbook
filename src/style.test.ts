/// <reference types="node" />
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const CSS = readFileSync(join(import.meta.dirname, "style.css"), "utf8").replace(
  /\/\*[\s\S]*?\*\//g,
  "",
);

/** No test browser shows these two Safari faults, so the CSS is read. */
describe("the shadows that Safari must draw", () => {
  /**
   * Safari (Mac and iOS) draws no shadow at all for two chained `drop-shadow()` around 3D parts, and
   * iOS 27.3 can also leave changes inside undrawn.
   */
  it("has one filter function under the book, on .sb, and no other but forced colours' `none`", () => {
    const filters = [...CSS.matchAll(/(?<![\w-])filter\s*:\s*([^;}]+)/g)].map((f) => f[1]!.trim());
    expect(filters).toEqual(["drop-shadow(13px 24px 30px var(--sb-ground))", "none"]);
    expect(CSS).toMatch(/\n\.sb \{[^}]*filter: drop-shadow\(/);
  });

  /** At the pages' own depth, Safari can leave out a swinging board's shadow on them. */
  it("keeps a swinging board's shadow just over the pages", () => {
    expect(CSS).toMatch(/\n\.sb-cast \{[^}]*transform: translateZ\(0\.01px\)/);
  });
});
