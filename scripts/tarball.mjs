/**
 * What npm will pack for each published package, shared by the package checks (`check.mjs`) and
 * the release (`release.mjs`): every entry `exports` names, the docs npm shows, and nothing else.
 */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { PUBLISHED } from "./packages.mjs";

/** The files each tarball must hold (every package ships the same). Anything else outside `dist/` is a mistake. */
export const NEEDED = [
  "package.json",
  "README.md",
  "LICENSE",
  "CHANGELOG.md",
  "dist/index.js",
  "dist/index.d.ts",
  "dist/style.css",
];

/** Scripts `npm pack` and `npm publish` would run: no package may have any. */
const LIFECYCLE = ["prepare", "prepack", "postpack", "prepublish", "prepublishOnly", "publish"];

/** Returns why one package's tarball is wrong, or an empty list. Runs `npm pack --dry-run`. */
const problemsOf = ({ dir, name }) => {
  const { scripts = {} } = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
  const lifecycle = LIFECYCLE.filter((script) => script in scripts);
  if (lifecycle.length) return [`${name} has lifecycle scripts: ${lifecycle.join(", ")}`];

  const pack = spawnSync("npm", ["pack", "--dry-run", "--json", "--ignore-scripts"], {
    cwd: dir,
    encoding: "utf8",
    shell: process.platform === "win32", // npm is npm.cmd there
  });
  if (pack.status !== 0) return [`npm pack failed for ${name}: ${pack.stderr}`];
  const packed = new Set(JSON.parse(pack.stdout)[0].files.map((file) => file.path));

  const problems = [];
  const missing = NEEDED.filter((path) => !packed.has(path));
  if (missing.length) problems.push(`${name}'s tarball misses ${missing.join(", ")}`);
  const stray = [...packed].filter((path) => !path.startsWith("dist/") && !NEEDED.includes(path));
  if (stray.length)
    problems.push(`${name}'s tarball holds files it shouldn't: ${stray.join(", ")}`);
  return problems;
};

/** Returns why any published package's tarball is wrong, or an empty list. */
export const tarballProblems = () => PUBLISHED.flatMap(problemsOf);
