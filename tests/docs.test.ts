/// <reference types="node" />
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import * as core from "../packages/core/src/index";
import { DEFAULTS } from "../packages/core/src/defaults";

/**
 * The docs keep up with the code: every setting, prop, handle and state member, label, CSS
 * variable and core export has its row in its own section, and every link inside the docs leads
 * somewhere. A new option can't ship undocumented.
 */

const ROOT = join(import.meta.dirname, "..");
const PACKAGES = join(ROOT, "packages");
const read = (path: string) => readFileSync(join(ROOT, path), "utf8").replaceAll("\r\n", "\n");
const README = read("README.md");
const CORE = read("docs/core.md");
const DOCS = [
  "README.md",
  "CONTRIBUTING.md",
  "SECURITY.md",
  "CODE_OF_CONDUCT.md",
  "CLAUDE.md",
  "packages/core/CHANGELOG.md",
  "packages/core/README.md",
  "packages/react/README.md",
  "packages/angular/README.md",
  "docs/how-it-works.md",
  "docs/core.md",
];

/** Markdown without its fenced code blocks (they hold no headings or links, but may look so). */
const prose = (markdown: string) => markdown.replace(/```[\s\S]*?```/g, "");

/** A `## ` section of the README, from its heading to the next one. */
const section = (heading: string): string => {
  const start = README.indexOf(`\n## ${heading}\n`);
  if (start < 0) throw new Error(`No "## ${heading}" section in the README`);
  const end = README.indexOf("\n## ", start + 1);
  return README.slice(start, end < 0 ? undefined : end);
};

/** Whether a table in `markdown` has a row for `name`: `| \`name\``, or `| \`name(…)`. */
const hasRow = (markdown: string, name: string) =>
  markdown.includes(`| \`${name}\``) || markdown.includes(`| \`${name}(`);

/** The members of a public interface (the props, or a type the components share), parsed. */
const members = (name: string): string[] => {
  const file = ts.createSourceFile(
    "types.ts",
    read(
      name === "SketchbookProps" ? "packages/react/src/types.ts" : "packages/browser/src/stage.ts",
    ),
    ts.ScriptTarget.Latest,
  );
  const found = file.statements.find(
    (s): s is ts.InterfaceDeclaration => ts.isInterfaceDeclaration(s) && s.name.text === name,
  );
  if (!found) throw new Error(`No interface ${name}`);
  return found.members.flatMap((m) =>
    m.name && (ts.isIdentifier(m.name) || ts.isStringLiteral(m.name)) ? [m.name.text] : [],
  );
};

/** The Angular component's inputs, as a template names them (an alias counts, not its field). */
const angularInputs = [
  ...read("packages/angular/src/sketchbook.ts").matchAll(
    /^ {2}readonly (\w+) = input(?:<[^;]*?>)?\((?:[^;]*?alias: "([\w-]+)")?/gm,
  ),
].map(([, field, alias]) => alias ?? field!);

/** The shipped React files' text (tests and stories left out). */
const reactCode = (readdirSync(join(PACKAGES, "react", "src"), { recursive: true }) as string[])
  .filter((f) => /\.tsx?$/.test(f) && !/\.(test|stories)\.tsx?$|stories[\\/]/.test(f))
  .map((f) => readFileSync(join(PACKAGES, "react", "src", f), "utf8"))
  .join("\n");

/** The variables the component writes itself, and the README's list of them. */
const componentCode =
  reactCode + read("packages/browser/src/stage.ts") + read("packages/browser/src/styles.ts");
const written = [...new Set([...componentCode.matchAll(/"(--sb-[a-z-]+)"/g)].map((m) => m[1]!))];
const writtenList = (() => {
  const styling = section("Styling");
  const start = styling.indexOf("The component writes these itself");
  return start < 0 ? "" : styling.slice(start, styling.indexOf("\n\n", start));
})();

/** GitHub's anchor for a heading: lower case, punctuation dropped (not `-` or `_`), spaces as hyphens. */
const slug = (heading: string) =>
  heading
    .toLowerCase()
    .replace(/[^\p{L}\p{N} _-]/gu, "")
    .replace(/ /g, "-");

describe("the README documents", () => {
  it.each(Object.keys(DEFAULTS))("the setting %s, in Settings", (name) => {
    expect(hasRow(section("Settings"), name)).toBe(true);
  });

  it.each(members("SketchbookProps"))("the prop %s, in Props", (name) => {
    expect(hasRow(section("Props"), name)).toBe(true);
  });

  it("the Angular component's inputs: the props, but those its section names otherwise", () => {
    const otherwise = members("SketchbookProps").filter((name) => !angularInputs.includes(name));
    expect(angularInputs.filter((name) => !hasRow(section("Props"), name))).toEqual([]);
    expect(otherwise.filter((name) => !section("Angular").includes(`\`${name}\``))).toEqual([]);
  });

  it.each(members("SketchbookHandle"))("the handle's %s, in Handle", (name) => {
    expect(hasRow(section("Handle"), name)).toBe(true);
  });

  it.each(members("SketchbookState"))("the state's %s, in State", (name) => {
    expect(hasRow(section("State"), name)).toBe(true);
  });

  it.each(members("SketchbookLabels"))("the label %s, in the labels sample", (name) => {
    const a11y = section("Accessibility");
    const sample = a11y.slice(
      a11y.indexOf("labels={{"),
      a11y.indexOf("}}", a11y.indexOf("labels={{")),
    );
    expect(sample).toMatch(new RegExp(`\\b${name}:`));
  });

  // Every variable the styles read: a project sets it (a row in Styling), or the component
  // writes it (in the list of those not to set).
  const variables = [
    ...new Set([...read("packages/core/src/style.css").matchAll(/--sb-[a-z-]+/g)].map((m) => m[0])),
  ];
  it.each(variables)("the CSS variable %s, in Styling", (name) => {
    const listed = written.includes(name)
      ? writtenList.includes(`\`${name}\``)
      : hasRow(section("Styling"), name);
    expect(listed).toBe(true);
  });

  it.each(written)("the written variable %s, as one not to set", (name) => {
    expect(writtenList).toContain(`\`${name}\``);
  });
});

describe("docs/core.md documents", () => {
  it.each(Object.keys(core))("the core's %s, in its reference", (name) => {
    expect(hasRow(CORE, name)).toBe(true);
  });
});

describe("the docs' links", () => {
  it.each(DOCS)("%s: every relative link and anchor leads somewhere", (path) => {
    const text = prose(read(path));
    const anchors = new Set(
      [...text.matchAll(/^#{1,6} (.+)$/gm)].map((m) => slug(m[1]!.replace(/`/g, ""))),
    );
    for (const [, target] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^[a-z]+:/i.test(target!)) continue; // https:, mailto:
      const [file, anchor] = target!.split("#");
      if (file) {
        expect(existsSync(join(ROOT, dirname(path), file)), `${path} → ${target}`).toBe(true);
      } else if (anchor) {
        expect(anchors.has(anchor), `${path} → #${anchor}`).toBe(true);
      }
    }
  });
});
