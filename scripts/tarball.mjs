/**
 * What npm will pack, shared by the package checks (`check.mjs`) and the release (`release.mjs`):
 * every entry `exports` names, the docs npm shows, and nothing else.
 */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

export const root = join(import.meta.dirname, "..");

/** The files the tarball must hold. Anything else outside `dist/` is a mistake. */
export const NEEDED = [
  "package.json",
  "README.md",
  "LICENSE",
  "CHANGELOG.md",
  "dist/index.js",
  "dist/index.d.ts",
  "dist/react/index.js",
  "dist/react/index.d.ts",
  "dist/style.css",
  "dist/angular/index.js",
  "dist/angular/index.d.ts",
];

/** Scripts `npm pack` and `npm publish` would run: the package must have none. */
const LIFECYCLE = ["prepare", "prepack", "postpack", "prepublish", "prepublishOnly", "publish"];

/** Returns why the tarball is wrong, or an empty list. Runs `npm pack --dry-run`. */
export const tarballProblems = () => {
  const { scripts = {} } = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  const lifecycle = LIFECYCLE.filter((name) => name in scripts);
  if (lifecycle.length) return [`package.json has lifecycle scripts: ${lifecycle.join(", ")}`];

  const pack = spawnSync("npm", ["pack", "--dry-run", "--json", "--ignore-scripts"], {
    cwd: root,
    encoding: "utf8",
    shell: process.platform === "win32", // npm is npm.cmd there
  });
  if (pack.status !== 0) return [`npm pack failed: ${pack.stderr}`];
  const packed = new Set(JSON.parse(pack.stdout)[0].files.map((file) => file.path));

  const problems = [];
  const missing = NEEDED.filter((path) => !packed.has(path));
  if (missing.length) problems.push(`the tarball misses ${missing.join(", ")}`);
  const stray = [...packed].filter((path) => !path.startsWith("dist/") && !NEEDED.includes(path));
  if (stray.length) problems.push(`the tarball holds files it shouldn't: ${stray.join(", ")}`);
  return problems;
};
