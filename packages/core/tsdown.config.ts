import { defineConfig } from "tsdown";

/**
 * The core's build: ESM and type declarations in `dist/`, the files `package.json`'s `exports`
 * name, and the styles every renderer uses. The syntax targets the browsers the README supports
 * (no `engines` field: tsdown would read a Node version from it).
 */
export default defineConfig({
  entry: { index: "src/index.ts" },
  tsconfig: "../../tsconfig.build.json",
  format: "esm",
  platform: "neutral",
  target: ["chrome102", "firefox112", "safari16"],
  dts: true,
  outDir: "dist",
  clean: true,
  outExtensions: () => ({ js: ".js", dts: ".d.ts" }),
  // Shipped as it is: tsdown doesn't process CSS without a plugin.
  copy: [{ from: "src/style.css", to: "dist" }],
});
