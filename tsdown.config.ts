import { defineConfig } from "tsdown";

/**
 * The build: ESM and type declarations in `dist/`, the files `package.json`'s `exports` name.
 * The syntax targets the browsers the README supports (no `engines` field: tsdown would read a
 * Node version from it).
 */
export default defineConfig({
  entry: { index: "src/index.ts", "react/index": "src/react/index.ts" },
  tsconfig: "tsconfig.build.json",
  format: "esm",
  platform: "neutral",
  target: ["chrome102", "firefox112", "safari16"],
  dts: true,
  outDir: "dist",
  clean: true,
  // A shared chunk's name follows its content: where dist/ is served with a long cache, a new
  // entry never loads an old chunk. tsdown's default follows the modules' paths only.
  hash: "content",
  outExtensions: () => ({ js: ".js", dts: ".d.ts" }),
  // React is the host's (an optional peer): never bundled.
  deps: { neverBundle: ["react", /^react\//] },
  // Shipped as it is: tsdown doesn't process CSS without a plugin.
  copy: [{ from: "src/style.css", to: "dist" }],
});
