import { defineConfig } from "tsdown";

/**
 * The React component's build: one ESM file and its declarations in `dist/`, with the core and
 * the shared browser code bundled in (the package has no dependencies), and the core's styles.
 * The syntax targets the browsers the README supports.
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
  // A shared chunk's name follows its content: where dist/ is served with a long cache, a new
  // entry never loads an old chunk. tsdown's default follows the modules' paths only.
  hash: "content",
  outExtensions: () => ({ js: ".js", dts: ".d.ts" }),
  // React is the host's (a peer): never bundled.
  deps: { neverBundle: ["react", /^react\//] },
  copy: [{ from: "../core/src/style.css", to: "dist" }],
});
