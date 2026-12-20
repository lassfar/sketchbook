/**
 * The release, run by `.github/workflows/release.yml` (see CONTRIBUTING for the routine).
 *
 * The published packages (core, react, angular) share one version, and are released together.
 *
 * `node scripts/release.mjs plan`: should this commit be released? Yes when no changeset is
 * pending, the tag `v<version>` doesn't exist and npm has none of the packages at the version.
 * Writes `release` and `version` to `$GITHUB_OUTPUT`. Needs no install.
 *
 * `node scripts/release.mjs publish [--dry-run]`: in a checkout holding each package's checked
 * `dist/`, checks npm and the tarballs again, creates the tag, stages each package on npm
 * (`npm stage publish`, through trusted publishing: no token; the tag goes again if the first
 * fails), then drafts the GitHub Release from the CHANGELOGs.
 * A maintainer approves the staged versions on npmjs.com (2FA) and publishes the draft.
 * `--dry-run` runs every check and prints the release notes, but stages and tags nothing.
 *
 * The tag is the "already done" marker: a staged version may not show in `npm view`. If a staged
 * version is rejected, delete its tag (and draft release) before releasing it again.
 */
import { spawnSync } from "node:child_process";
import { appendFileSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { PUBLISHED, root, version } from "./packages.mjs";
import { tarballProblems } from "./tarball.mjs";

/** `npm stage publish` needs npm 11.15.0 or later. */
const NPM_MIN = [11, 15, 0];

const [mode, ...flags] = process.argv.slice(2);
const dryRun = flags.includes("--dry-run");

const fail = (message) => {
  console.error(`\n✗ ${message}`);
  process.exit(1);
};

/** Runs a command; returns its result without throwing. */
const exec = (command, args, options = {}) =>
  spawnSync(command, args, {
    cwd: root,
    encoding: "utf8",
    shell: process.platform === "win32",
    ...options,
  });

/** Runs a command with its output shown, or stops the release. */
const must = (label, command, args) => {
  console.log(`\n▸ ${label}`);
  const { status } = exec(command, args, { stdio: "inherit" });
  if (status !== 0) fail(`${label} failed`);
};

const tag = `v${version}`;
const names = PUBLISHED.map((p) => p.name).join(", ");
const repo = process.env.GITHUB_REPOSITORY ?? "lassfar/sketchbook";

const pendingChangesets = () =>
  readdirSync(join(root, ".changeset")).filter(
    (file) => file.endsWith(".md") && file !== "README.md",
  );

/** Whether the tag exists on GitHub (through `gh`, with `GH_TOKEN`). */
const tagExists = () => {
  const { status, stdout, stderr } = exec("gh", [
    "api",
    `repos/${repo}/git/matching-refs/tags/${tag}`,
    "--jq",
    ".[].ref",
  ]);
  if (status !== 0) fail(`couldn't read the tags: ${stderr}`);
  return stdout.split("\n").includes(`refs/tags/${tag}`);
};

/** Whether npm already has `name` at this version (published; a staged one may not show). */
const onNpm = (name) => {
  const { status, stdout, stderr } = exec("npm", [
    "view",
    `${name}@${version}`,
    "version",
    "--json",
  ]);
  if (status === 0) return stdout.trim() !== "";
  if (/E404|404 Not Found/.test(stderr)) return false;
  return fail(`couldn't ask npm about ${name}@${version}: ${stderr}`);
};

/** A package's CHANGELOG section of this version, without its `## <version>` heading. */
const section = ({ dir, name }) => {
  const changelog = readFileSync(join(dir, "CHANGELOG.md"), "utf8");
  const start = changelog.indexOf(`\n## ${version}\n`);
  if (start < 0) fail(`${name}'s CHANGELOG.md has no "## ${version}" section`);
  const body = changelog.slice(start + `\n## ${version}\n`.length);
  const end = body.indexOf("\n## ");
  return (end < 0 ? body : body.slice(0, end)).trim();
};

/**
 * The release notes: the summary line once (each package's section starts with it), then each
 * package's bullets under its name. A package with nothing to say is left out.
 */
const releaseNotes = () => {
  const sections = PUBLISHED.map((p) => ({ name: p.name, text: section(p) }));
  const first = sections.find((s) => s.text)?.text ?? "";
  const summary = first.startsWith("- ") ? "" : first.split("\n\n")[0];
  const parts = sections
    .map(({ name, text }) => ({
      name,
      text: text.startsWith(summary) ? text.slice(summary.length).trim() : text,
    }))
    .filter(({ text }) => text)
    .map(({ name, text }) => `### ${name}\n\n${text}`);
  if (!parts.length) fail("the CHANGELOGs say nothing for this version");
  return [summary, ...parts].filter(Boolean).join("\n\n");
};

/** The first package npm already has at this version, or undefined. */
const anyOnNpm = () => PUBLISHED.find((p) => onNpm(p.name))?.name;

const npmVersion = () => exec("npm", ["--version"]).stdout.trim();

const npmIsRecentEnough = (found) => {
  const parts = found.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    if (parts[i] !== NPM_MIN[i]) return parts[i] > NPM_MIN[i];
  }
  return true;
};

const output = (values) => {
  const lines = Object.entries(values).map(([key, value]) => `${key}=${value}`);
  console.log(lines.join("\n"));
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${lines.join("\n")}\n`);
};

if (mode === "plan") {
  const pending = pendingChangesets();
  const reason = pending.length
    ? `${pending.length} changeset(s) pending: the version pull request comes first`
    : tagExists()
      ? `${tag} is already tagged`
      : anyOnNpm()
        ? `npm already has ${anyOnNpm()}@${version}`
        : "";
  console.log(reason ? `No release: ${reason}.` : `Release ${names} at ${version}.`);
  output({ release: reason ? "false" : "true", version });
} else if (mode === "publish") {
  console.log(`${dryRun ? "Dry run: " : ""}releasing ${names} at ${version}`);

  const pending = pendingChangesets();
  if (pending.length) fail(`changesets are pending: ${pending.join(", ")}`);
  if (tagExists()) fail(`${tag} already exists`);
  const published = anyOnNpm();
  if (published) fail(`npm already has ${published}@${version}`);

  const found = npmVersion();
  console.log(`\n▸ npm ${found}`);
  if (!npmIsRecentEnough(found)) {
    const message = `npm ${NPM_MIN.join(".")} or later is needed for \`npm stage publish\``;
    if (dryRun) console.warn(`  (dry run) ${message}`);
    else fail(message);
  }

  console.log("\n▸ Each tarball holds every entry, and nothing else");
  const problems = tarballProblems();
  if (problems.length) fail(problems.join("; "));

  if (!dryRun && !process.env.GITHUB_SHA)
    fail("GITHUB_SHA is not set: the release runs in GitHub Actions");

  const notes = releaseNotes();
  console.log(`\n▸ Release notes\n\n${notes}\n`);

  if (dryRun) {
    console.log(
      `✓ Dry run passed: would tag ${tag}, stage ${names} at ${version}, draft the release`,
    );
    process.exit(0);
  }

  // The tag first: it marks the version as released, so a re-run can never stage it twice. If
  // the stage fails, the tag goes again and a re-run starts clean.
  must("Tag", "gh", [
    "api",
    "--method",
    "POST",
    `repos/${repo}/git/refs`,
    "-f",
    `ref=refs/tags/${tag}`,
    "-f",
    `sha=${process.env.GITHUB_SHA}`,
  ]);

  // Trusted publishing: npm exchanges the workflow's OIDC token, and adds provenance. One package
  // after the other: if the first fails, nothing is staged and the tag goes again; if a later one
  // fails, the ones before it stay staged, so the maintainer finishes by hand.
  const staged = [];
  for (const { dir, name } of PUBLISHED) {
    console.log(`\n▸ Stage ${name} on npm`);
    const stage = exec("npm", ["stage", "publish", "--access", "public"], {
      cwd: dir,
      stdio: "inherit",
    });
    if (stage.status === 0) {
      staged.push(name);
      continue;
    }
    if (staged.length) {
      fail(
        `staging ${name} failed after ${staged.join(", ")}: keep ${tag}, stage the rest by hand, and don't re-run`,
      );
    }
    const untag = exec("gh", ["api", "--method", "DELETE", `repos/${repo}/git/refs/tags/${tag}`]);
    fail(
      untag.status === 0
        ? `staging failed; ${tag} was removed, so the job can run again`
        : `staging failed, and ${tag} couldn't be removed: delete it by hand before running again`,
    );
  }

  console.log("\n▸ Draft the GitHub Release");
  const release = exec(
    "gh",
    [
      "release",
      "create",
      tag,
      "--repo",
      repo,
      "--draft",
      "--verify-tag",
      "--title",
      tag,
      "--notes-file",
      "-",
    ],
    { input: notes, stdio: ["pipe", "inherit", "inherit"] },
  );
  if (release.status !== 0) {
    fail(
      "the draft release failed: the packages are staged and tagged. Draft it by hand; don't re-run",
    );
  }

  console.log(
    `\n✓ ${names} at ${version} are staged. Approve them on npmjs.com, then publish the draft.`,
  );
} else {
  fail("usage: node scripts/release.mjs plan | publish [--dry-run]");
}
