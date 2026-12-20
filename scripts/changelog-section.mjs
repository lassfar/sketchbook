/**
 * After `changeset version`: puts the new version's section of each package's CHANGELOG in the
 * house style.
 * Changesets groups the bullets under `### Major Changes`, `### Minor Changes` and
 * `### Patch Changes` (fixed in its core, so the plugin, `changelog.mjs`, can't drop them). This
 * takes those headings away, keeps the bullets as one list, in the same order, and puts the
 * release's summary line first.
 *
 * The summary line comes from `.changeset/release.txt`, written by the maintainer before the
 * release (Changesets reads only `.md` files there, so it leaves it alone). Once used, the file
 * goes, as a changeset does. Without it, the section is bullets only, with a warning.
 *
 * The packages are released together, so the summary line heads each package's section. A package
 * with nothing to say in a release (an empty section) gets none.
 *
 * Only the section of the version now in each `package.json` changes. A section already in the house
 * style (no type heading) is left as it is, so running this twice changes nothing.
 */
import {
  existsSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { format, resolveConfig } from "prettier";

const HEADING = /^### (?:Major|Minor|Patch) Changes[ \t]*$/;

/**
 * The CHANGELOG with `version`'s section in the house style, or null when it already is.
 * `summary` is the release's summary line, or "" for bullets only.
 */
export function houseStyle(changelog, version, summary) {
  const heading = `\n## ${version}\n`;
  const start = changelog.indexOf(heading);
  if (start < 0) throw new Error(`CHANGELOG.md has no "## ${version}" section`);
  const from = start + heading.length;
  const next = changelog.indexOf("\n## ", from);
  const to = next < 0 ? changelog.length : next + 1;
  const lines = changelog.slice(from, to).split("\n");
  if (!lines.some((line) => HEADING.test(line))) return null;

  // Without the headings, the groups' lists become one: a blank line before a bullet goes, and
  // one inside a bullet (before an indented paragraph) stays.
  const kept = lines.filter((line) => !HEADING.test(line));
  const body = kept.filter((line, i) => line.trim() !== "" || !nextIsBullet(kept, i));
  const bullets = body.join("\n").trim();
  const section = [summary.trim(), bullets].filter(Boolean).join("\n\n");
  return `${changelog.slice(0, from)}\n${section}\n${next < 0 ? "" : `\n${changelog.slice(to)}`}`;
}

/** Whether the next line with text after `i` starts a bullet (or there's none). */
function nextIsBullet(lines, i) {
  const after = lines.slice(i + 1).find((line) => line.trim() !== "");
  return after === undefined || after.startsWith("- ");
}

/**
 * Rewrites the CHANGELOG.md of each package in `root`'s `packages/`, then formats it with the
 * project's Prettier settings. `release.txt` goes once every package has its summary.
 */
export async function run(root, log = console) {
  const summaryPath = join(root, ".changeset", "release.txt");
  const hasFile = existsSync(summaryPath);
  const summary = hasFile ? readFileSync(summaryPath, "utf8").trim() : "";

  const folders = readdirSync(join(root, "packages")).filter((folder) =>
    existsSync(join(root, "packages", folder, "CHANGELOG.md")),
  );
  for (const folder of folders) {
    const dir = join(root, "packages", folder);
    const name = `packages/${folder}/CHANGELOG.md`;
    const { version } = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
    const changelogPath = join(dir, "CHANGELOG.md");
    const changed = houseStyle(readFileSync(changelogPath, "utf8"), version, summary);
    if (changed === null) {
      log.log(`${name} → ${version} already in the house style`);
      continue;
    }
    const options = { ...(await resolveConfig(changelogPath)), filepath: changelogPath };
    writeFileSync(changelogPath, await format(changed, options));
    if (summary) log.log(`${name} → ${version}: summary line and bullets`);
    else {
      const why = hasFile ? "an empty .changeset/release.txt" : "no .changeset/release.txt";
      log.warn(`${name} → ${version}: ${why}, so bullets only`);
    }
  }
  if (hasFile) rmSync(summaryPath);
}

// Run as a script (not imported by the tests). Both paths are real ones: through a symlinked
// folder (macOS's /tmp), argv keeps the link and the module's URL doesn't.
const script = process.argv[1] && existsSync(process.argv[1]) ? realpathSync(process.argv[1]) : "";
if (script && import.meta.url === pathToFileURL(script).href) {
  run(join(import.meta.dirname, "..")).catch((error) => {
    console.error(`✗ ${error.message}`);
    process.exit(1);
  });
}
