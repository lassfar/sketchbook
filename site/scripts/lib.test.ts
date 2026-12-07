/**
 * The generated pages' helpers, on small fixture files (no network). Run: `npm test` in `site/`.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { frontmatter, missingCoreRows, rewriteLinks, section, siteUrl, splitTitle } from "./lib.ts";

const fixture = (name: string) =>
  readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8");
const README = fixture("readme.md");
const CORE = fixture("core.md");

test("section: from its heading to the next one", () => {
  const props = section(README, "Props");
  assert.ok(props.startsWith("## Props\n"));
  assert.ok(props.includes("| `ref`"));
  assert.ok(!props.includes("## Settings"));
});

test("section: the last one runs to the end", () => {
  assert.ok(section(README, "Stability").includes("docs/fold.svg"));
});

test("section: without its heading, for a page of one section", () => {
  assert.ok(section(README, "Settings", false).startsWith("```tsx"));
});

test("section: a missing heading throws", () => {
  assert.throws(() => section(README, "Labels"), /No "## Labels" section/);
});

test("splitTitle: the first-line title, and the rest", () => {
  const { title, body } = splitTitle(CORE);
  assert.equal(title, "The core, without React");
  assert.ok(body.startsWith("See the"));
  assert.throws(() => splitTitle("No title\n"), /doesn't start with/);
});

test("siteUrl: README anchors go to their page", () => {
  assert.equal(siteUrl("#settings", "README.md"), "/reference/settings/");
  assert.equal(siteUrl("#handle", "README.md"), "/reference/component/#handle");
  assert.equal(siteUrl("#reduced-motion", "README.md"), "/guides/accessibility/#reduced-motion");
  assert.throws(() => siteUrl("#nowhere", "README.md"), /Unknown README anchor "#nowhere"/);
});

test("siteUrl: files, from the root and from docs/", () => {
  assert.equal(siteUrl("docs/core.md", "README.md"), "/reference/core/");
  assert.equal(siteUrl("docs/how-it-works.md", "README.md"), "/how-it-works/");
  assert.equal(siteUrl("CHANGELOG.md", "README.md"), "/changelog/");
  assert.equal(siteUrl("docs/fold.svg", "README.md"), "/generated/fold.svg");
  assert.equal(siteUrl("fold.svg", "docs/how-it-works.md"), "/generated/fold.svg");
  assert.equal(siteUrl("core.md", "docs/how-it-works.md"), "/reference/core/");
  assert.equal(
    siteUrl("../README.md#stability", "docs/core.md"),
    "/reference/compatibility/#stability",
  );
  assert.equal(
    siteUrl("how-it-works.md#2-the-fold-line", "docs/core.md"),
    "/how-it-works/#2-the-fold-line",
  );
  assert.equal(
    siteUrl("CONTRIBUTING.md", "README.md"),
    "https://github.com/lassfar/sketchbook/blob/main/CONTRIBUTING.md",
  );
});

test("siteUrl: in-page anchors in docs/ files and external links stay", () => {
  assert.equal(siteUrl("#5-drawing-it-with-css", "docs/how-it-works.md"), "#5-drawing-it-with-css");
  assert.equal(siteUrl("https://semver.org", "README.md"), "https://semver.org");
  assert.equal(siteUrl("mailto:a@b.c", "README.md"), "mailto:a@b.c");
});

test("siteUrl: a file the site doesn't show throws", () => {
  assert.throws(() => siteUrl("src/index.ts", "README.md"), /Unknown link "src\/index.ts"/);
  assert.throws(() => siteUrl("../package.json", "docs/core.md"), /Unknown link/);
});

test("rewriteLinks: links and images, code left alone", () => {
  const out = rewriteLinks(README, "README.md");
  assert.ok(out.includes("(see [Settings](/reference/settings/))"));
  assert.ok(out.includes("[link in prose](/reference/component/#props)"));
  assert.ok(out.includes("[CHANGELOG](/changelog/)"));
  assert.ok(out.includes('![The fold](/generated/fold.svg "The fold")'));
  assert.ok(out.includes("[demo](https://lassfar.github.io/sketchbook)"));
  // Inline code and fenced blocks: untouched, though `#nowhere` would throw as a link.
  assert.ok(out.includes("`[x](#nowhere)`"));
  assert.ok(out.includes("[not a link](#nowhere)"));
});

test("rewriteLinks: an unknown link fails", () => {
  assert.throws(() => rewriteLinks("See [it](scripts/x.mjs).", "README.md"), /Unknown link/);
});

test("missingCoreRows: every export needs a row", () => {
  assert.deepEqual(missingCoreRows(["createBook", "DEFAULTS"], CORE), []);
  assert.deepEqual(missingCoreRows(["createBook", "planStep"], CORE), ["planStep"]);
});

test("frontmatter: title, description, order", () => {
  assert.equal(
    frontmatter({ title: 'A "quoted" title', description: "Words.", order: 2 }),
    '---\ntitle: "A \\"quoted\\" title"\ndescription: "Words."\nsidebar:\n  order: 2\n---\n',
  );
});

test("frontmatter: a sidebar label", () => {
  assert.equal(
    frontmatter({ title: "The core, without React", description: "D.", order: 4, label: "Core" }),
    '---\ntitle: "The core, without React"\ndescription: "D."\nsidebar:\n  label: "Core"\n  order: 4\n---\n',
  );
});
