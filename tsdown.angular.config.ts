import { defineConfig } from "tsdown";
export default defineConfig({
  entry: [
    "node_modules/.cache/sketchbook-angular/angular/index.js",
    "node_modules/.cache/sketchbook-angular/angular/index.d.ts",
  ],
  outDir: "dist/angular",
  format: "esm",
  platform: "neutral",
  dts: true,
  deps: { neverBundle: [/^@angular\//] },
  outExtensions: () => ({ js: ".js", dts: ".d.ts" }),
});
