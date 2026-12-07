/**
 * Writes the site's generated pages from the installed release of @lassfar/sketchbook: the
 * reference (from its README), the changelog, and the core and "How it works" pages (from the
 * `docs/` files at the release's git tag, which aren't in the tarball). Everything comes from one
 * version, so the site never shows behaviour that isn't released.
 *
 * Fails, and so fails the build, on a missing README section, a link the site can't show, or a
 * core export with no row in the core's reference. Run: `npm run generate` (the build runs it).
 * The outputs are git-ignored.
 */
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  frontmatter,
  missingCoreRows,
  rewriteLinks,
  section,
  splitTitle,
  type Source,
} from "./lib.ts";

const site = new URL("../", import.meta.url);
const at = (path: string) => fileURLToPath(new URL(path, site));

// Start clean: a page dropped or renamed here must not linger in the git-ignored output, where
// it would still build locally but not on a fresh checkout.
for (const path of [
  "src/content/docs/reference/",
  "src/content/docs/changelog.md",
  "src/content/docs/how-it-works.md",
  "public/generated/",
]) {
  await rm(at(path), { recursive: true, force: true });
}

// The installed package: its README, changelog and version.
const pkgUrl = import.meta.resolve("@lassfar/sketchbook/package.json");
const pkgDir = new URL("./", pkgUrl);
const { version } = JSON.parse(await readFile(new URL("package.json", pkgDir), "utf8")) as {
  version: string;
};
const readme = await readFile(new URL("README.md", pkgDir), "utf8");
const changelog = await readFile(new URL("CHANGELOG.md", pkgDir), "utf8");

/** A `docs/` file at the release's tag, cached in `site/.cache/` (an offline `npm run dev`). */
async function tagged(name: string): Promise<string> {
  const cached = at(`.cache/docs/v${version}/${name}`);
  try {
    return await readFile(cached, "utf8");
  } catch {
    // Not cached yet: download it.
  }
  const url = `https://raw.githubusercontent.com/lassfar/sketchbook/v${version}/docs/${name}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Download failed (${response.status}): ${url}`);
  const text = await response.text();
  // Written beside, then renamed: an interrupted run never leaves a cut file in the cache.
  await mkdir(dirname(cached), { recursive: true });
  await writeFile(`${cached}.tmp`, text);
  await rename(`${cached}.tmp`, cached);
  return text;
}

const [coreMd, howMd, foldSvg] = await Promise.all(
  ["core.md", "how-it-works.md", "fold.svg"].map(tagged),
);

// The core's reference must list every export of the installed core.
const core = (await import("@lassfar/sketchbook")) as Record<string, unknown>;
const missing = missingCoreRows(Object.keys(core), coreMd!);
if (missing.length) {
  throw new Error(`docs/core.md v${version} has no row for: ${missing.join(", ")}`);
}

const note = (from: string) =>
  `:::note\nFrom the ${from} of version ${version}, the one this site installs.\n:::\n`;

/** One generated page: frontmatter, a note on its source, its body with links for the site. */
async function page(
  path: string,
  meta: Parameters<typeof frontmatter>[0],
  body: string,
  from: Source,
  source = "README",
) {
  const file = at(`src/content/docs/${path}`);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, `${frontmatter(meta)}\n${note(source)}\n${rewriteLinks(body, from)}`);
}

const sections = (...headings: string[]) => headings.map((h) => section(readme, h)).join("\n");

await page(
  "reference/component.md",
  {
    title: "Component",
    description: "The <Sketchbook> component: its props, its handle, its state, and how it reacts.",
    order: 1,
  },
  sections("Props", "Handle", "State", "Interaction"),
  "README.md",
);
await page(
  "reference/settings.md",
  {
    title: "Settings",
    description: "The settings prop: every duration, threshold and size, with its default.",
    order: 2,
  },
  section(readme, "Settings", false),
  "README.md",
);
await page(
  "reference/css-variables.md",
  {
    title: "CSS variables",
    description: "The --sb-* variables that colour and texture the book, and the ones not to set.",
    order: 3,
  },
  section(readme, "Styling", false),
  "README.md",
);
const coreDoc = splitTitle(coreMd!);
await page(
  "reference/core.md",
  {
    title: coreDoc.title,
    description: "The book model and the fold's geometry as pure functions, without React.",
    order: 4,
    label: "Core",
  },
  coreDoc.body,
  "docs/core.md",
  "core's documentation",
);
await page(
  "reference/compatibility.md",
  {
    title: "Compatibility",
    description: "Browser support, known limits, and what the version number promises.",
    order: 5,
  },
  sections("Browser support", "Known limits", "Stability"),
  "README.md",
);
const howDoc = splitTitle(howMd!);
await page(
  "how-it-works.md",
  { title: howDoc.title, description: "How a page folds: the geometry, step by step." },
  howDoc.body,
  "docs/how-it-works.md",
  "documentation",
);
await page(
  "changelog.md",
  { title: "Changelog", description: "Every release of @lassfar/sketchbook." },
  splitTitle(changelog).body,
  "CHANGELOG.md",
  "changelog",
);

const fold = at("public/generated/fold.svg");
await mkdir(dirname(fold), { recursive: true });
await writeFile(fold, foldSvg!);

console.log(`Generated the reference, the changelog and How it works from v${version}.`);
