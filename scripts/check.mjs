/**
 * Everything a release needs, in order, stopping at the first failure: types, the build of every
 * package, then what npm will get for each: the tarball's files, publint, attw and the size budget.
 *
 * No package may have lifecycle scripts (`prepare`, `prepack`…): `npm pack` would run them, and
 * the tarball check, attw and the release all pack the packages. The tarball check fails on them.
 */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { PUBLISHED, root } from "./packages.mjs";
import { tarballProblems } from "./tarball.mjs";

/**
 * Runs a tool installed in the workspace (`pnpm exec` never downloads one), or pnpm itself
 * (`exec` false), or stops the checks.
 */
const run = (label, args, exec = true) => {
  console.log(`\n▸ ${label}`);
  const { status, error } = spawnSync("pnpm", exec ? ["exec", ...args] : args, {
    cwd: root,
    stdio: "inherit",
    shell: process.platform === "win32", // pnpm is pnpm.cmd there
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
run("Build every package", ["-r", "build"], false);

// The React entry renders on the client: a Next.js (or any React Server Components) app must
// see "use client" at the top of the built file, or importing it from a server file fails.
console.log('\n▸ "use client" heads the React entry');
const reactEntry = readFileSync(join(root, "packages", "react", "dist", "index.js"), "utf8");
if (!/^["']use client["'];?/.test(reactEntry))
  fail('packages/react/dist/index.js must start with "use client"');

// What npm will pack: every entry `exports` names, never an empty or source-only package.
console.log("\n▸ Each tarball holds every entry, and nothing else");
const problems = tarballProblems();
if (problems.length) fail(problems.join("; "));

for (const { folder, name } of PUBLISHED) {
  const dir = `packages/${folder}`;
  run(`publint: ${name}`, ["publint", "--strict", dir]);
  run(`Are the types wrong? ${name}`, [
    "attw",
    "--pack",
    dir,
    "--profile",
    "esm-only",
    "--exclude-entrypoints",
    "style.css",
    "package.json",
  ]);
}
run("Size budget", ["size-limit"]);

console.log("\n✓ All package checks passed");
