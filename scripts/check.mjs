/**
 * Everything a release needs, in order, stopping at the first failure: types, the build, then
 * what npm will get: the tarball's files, publint, attw and the size budget.
 *
 * `package.json` must have no lifecycle scripts (`prepare`, `prepack`…): `npm pack` would run them,
 * and the tarball check, attw and the release all pack the package. The tarball check fails on them.
 */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { root, tarballProblems } from "./tarball.mjs";

/** Runs a tool installed with the package (never downloads one), or stops the checks. */
const run = (label, args) => {
  console.log(`\n▸ ${label}`);
  const { status, error } = spawnSync("npx", ["--no-install", ...args], {
    cwd: root,
    stdio: "inherit",
    shell: process.platform === "win32", // npx is npx.cmd there
  });
  if (status !== 0) {
    console.error(`\n✗ ${label} failed${error ? `: ${error.message}` : ""}`);
    process.exit(status ?? 1);
  }
};

const fail = (message) => {
  console.error(`\n✗ ${message}`);
  process.exit(1);
};

run("Types", ["tsc", "-p", "."]);
run("Types of what ships (explicit on every export)", ["tsc", "-p", "tsconfig.build.json"]);
run("Build", ["tsdown"]);
run("Compile Angular templates", ["ngc", "-p", "tsconfig.angular.json"]);
run("Bundle Angular", ["tsdown", "-c", "tsdown.angular.config.ts"]);

// The React entry renders on the client: a Next.js (or any React Server Components) app must
// see "use client" at the top of the built file, or importing it from a server file fails.
console.log('\n▸ "use client" heads the React entry');
const reactEntry = readFileSync(join(root, "dist", "react", "index.js"), "utf8");
if (!/^["']use client["'];?/.test(reactEntry))
  fail('dist/react/index.js must start with "use client"');

// What npm will pack: every entry `exports` names, never an empty or source-only package.
console.log("\n▸ The tarball holds every entry, and nothing else");
const problems = tarballProblems();
if (problems.length) fail(problems.join("; "));

run("publint", ["publint", "--strict"]);
run("Are the types wrong?", [
  "attw",
  "--pack",
  ".",
  "--profile",
  "esm-only",
  "--exclude-entrypoints",
  "style.css",
  "package.json",
]);
run("Size budget", ["size-limit"]);

console.log("\n✓ All package checks passed");
