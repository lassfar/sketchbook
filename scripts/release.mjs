/**
 * The release, run by `.github/workflows/release.yml` (see CONTRIBUTING for the routine).
 *
 * `node scripts/release.mjs plan`: should this commit be released? Yes when no changeset is
 * pending, the tag `v<version>` doesn't exist and npm doesn't have the version. Writes `release`
 * and `version` to `$GITHUB_OUTPUT`. Needs no install.
 *
 * `node scripts/release.mjs publish [--dry-run]`: in a folder holding the checked `dist/`, checks
 * npm and the tarball again, creates the tag, stages the version on npm (`npm stage publish`,
 * through trusted publishing: no token; the tag goes again if this fails), then drafts the
 * GitHub Release from the CHANGELOG.
 * A maintainer approves the staged version on npmjs.com (2FA) and publishes the draft.
 * `--dry-run` runs every check and prints the release notes, but stages and tags nothing.
 *
 * The tag is the "already done" marker: a staged version may not show in `npm view`. If a staged
 * version is rejected, delete its tag (and draft release) before releasing it again.
 */
import { spawnSync } from "node:child_process";
import { appendFileSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { root, tarballProblems } from "./tarball.mjs";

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

const { name, version } = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const tag = `v${version}`;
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

/** Whether npm already has this version (published; a staged one may not show). */
const onNpm = () => {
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

/** The CHANGELOG section of this version, without its `## <version>` heading. */
const releaseNotes = () => {
  const changelog = readFileSync(join(root, "CHANGELOG.md"), "utf8");
  const start = changelog.indexOf(`\n## ${version}\n`);
  if (start < 0) fail(`CHANGELOG.md has no "## ${version}" section`);
  const body = changelog.slice(start + `\n## ${version}\n`.length);
  const end = body.indexOf("\n## ");
  return (end < 0 ? body : body.slice(0, end)).trim();
};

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
      : onNpm()
        ? `npm already has ${name}@${version}`
        : "";
  console.log(reason ? `No release: ${reason}.` : `Release ${name}@${version}.`);
  output({ release: reason ? "false" : "true", version });
} else if (mode === "publish") {
  console.log(`${dryRun ? "Dry run: " : ""}releasing ${name}@${version}`);

  const pending = pendingChangesets();
  if (pending.length) fail(`changesets are pending: ${pending.join(", ")}`);
  if (tagExists()) fail(`${tag} already exists`);
  if (onNpm()) fail(`npm already has ${name}@${version}`);

  const found = npmVersion();
  console.log(`\n▸ npm ${found}`);
  if (!npmIsRecentEnough(found)) {
    const message = `npm ${NPM_MIN.join(".")} or later is needed for \`npm stage publish\``;
    if (dryRun) console.warn(`  (dry run) ${message}`);
    else fail(message);
  }

  console.log("\n▸ The tarball holds every entry, and nothing else");
  const problems = tarballProblems();
  if (problems.length) fail(problems.join("; "));

  if (!dryRun && !process.env.GITHUB_SHA)
    fail("GITHUB_SHA is not set: the release runs in GitHub Actions");

  const notes = releaseNotes();
  console.log(`\n▸ Release notes\n\n${notes}\n`);

  if (dryRun) {
    console.log(`✓ Dry run passed: would tag ${tag}, stage ${name}@${version}, draft its release`);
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

  // Trusted publishing: npm exchanges the workflow's OIDC token, and adds provenance.
  console.log("\n▸ Stage on npm");
  const stage = exec("npm", ["stage", "publish", "--access", "public"], { stdio: "inherit" });
  if (stage.status !== 0) {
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
      "the draft release failed: the version is staged and tagged. Draft it by hand; don't re-run",
    );
  }

  console.log(`\n✓ ${name}@${version} is staged. Approve it on npmjs.com, then publish the draft.`);
} else {
  fail("usage: node scripts/release.mjs plan | publish [--dry-run]");
}
