import { defineConfig } from "tsdown";

/**
 * The Angular component's build, after `ngc` (partial compilation, into `node_modules/.cache`):
 * one ESM file and its declarations in `dist/`, with the core and the shared browser code
 * bundled in (the package has no dependencies), and the core's styles.
 */
const compiled = "node_modules/.cache/sketchbook-angular/angular/src";

export default defineConfig({
  entry: [`${compiled}/index.js`, `${compiled}/index.d.ts`],
  format: "esm",
  platform: "neutral",
  target: ["chrome102", "firefox112", "safari16"],
  dts: true,
  outDir: "dist",
  clean: true,
  outExtensions: () => ({ js: ".js", dts: ".d.ts" }),
  // Angular is the host's (a peer): never bundled.
  deps: { neverBundle: [/^@angular\//] },
  copy: [{ from: "../core/src/style.css", to: "dist" }],
});
