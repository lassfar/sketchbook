import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import changelog, { createChangelog, formatLine, splitCloses } from "./changelog.mjs";
import { houseStyle, run } from "./changelog-section.mjs";

/**
 * The release notes come out in the house style: the plugin's bullets (with a stand-in for
 * changelog-github's GitHub calls, and once with the real one, offline), then the section after
 * `changeset version`, shaped as Changesets renders it.
 */

const REPO = "lassfar/sketchbook";
const PULL = `[#5](https://github.com/${REPO}/pull/5)`;
const COMMIT = `[\`4692678\`](https://github.com/${REPO}/commit/469267836f68d7890f9607a375a0b8901ae2cb09)`;
const ISSUE4 = `[#4](https://github.com/${REPO}/issues/4)`;

/** 0.1.1's changeset, as it was merged (#5). */
const FIX =
  "**Styles:** a lifted or turning page (a peek, a hold, a click, a key or a swipe) no longer makes the page around the book scroll longer. Paper that really shows below the book still counts, as it's still drawn: a corner pulled past the book's edge, or a tap on a top corner, which swings the turning page's lower edge below the book.";

/** changelog-github's template, filled as it fills it: the first line, then the rest indented. */
const standIn = ({ pull = "", commit = "" } = {}) => ({
  getReleaseLine: async (changeset, _type, options) => {
    const [first, ...rest] = changeset.summary.split("\n").map((l) => l.trimEnd());
    const tokens = { pull, commit, summary: first, ref: "", authors: "" };
    const line = options.template.replace(/\{(\w+)\}/g, (_, name) => tokens[name]);
    return `${line.trimEnd()}\n${rest.map((l) => `  ${l}`).join("\n")}`;
  },
  getDependencyReleaseLine: async () => "",
});

const line = (summary, links) =>
  createChangelog(standIn(links)).getReleaseLine({ id: "a", summary, releases: [] }, "patch", {
    repo: REPO,
  });

describe("splitCloses", () => {
  it("takes a last Closes line away, in any case, with or without a full stop", () => {
    expect(splitCloses("Text.\n\nCloses #4")).toEqual({ summary: "Text.", closes: 4 });
    expect(splitCloses("Text.\ncloses #12.\n")).toEqual({ summary: "Text.", closes: 12 });
  });

  it("keeps a Closes line that is the whole summary, so the bullet isn't empty", () => {
    expect(splitCloses("Closes #4\n")).toEqual({ summary: "Closes #4", closes: null });
  });

  it("leaves a summary without one, or with one inside the text", () => {
    expect(splitCloses("Text.\n")).toEqual({ summary: "Text.", closes: null });
    expect(splitCloses("This closes #4 for good.")).toEqual({
      summary: "This closes #4 for good.",
      closes: null,
    });
  });
});

describe("formatLine", () => {
  const issueUrl = (n) => `https://github.com/${REPO}/issues/${n}`;

  it("puts the links before the full stop", () => {
    expect(formatLine({ text: "Text.\n", link: PULL, closes: 4, issueUrl })).toBe(
      `- Text (${PULL}, closes ${ISSUE4}).`,
    );
  });

  it("puts the links on their own line after a code fence, a table or HTML", () => {
    for (const end of ["```", "~~~", "| a | b |", "</details>"]) {
      expect(formatLine({ text: `Text:\n  ${end}`, link: PULL, closes: null, issueUrl })).toBe(
        `- Text:\n  ${end}\n\n  (${PULL})`,
      );
    }
  });

  it("adds no parentheses without links", () => {
    expect(formatLine({ text: "Text.", link: "", closes: null, issueUrl })).toBe("- Text.");
  });
});

describe("the plugin", () => {
  it("writes 0.1.1's bullet in the house style", async () => {
    expect(await line(`${FIX}\n\nCloses #4\n`, { pull: PULL, commit: COMMIT })).toBe(
      `- ${FIX.slice(0, -1)} (${PULL}, closes ${ISSUE4}).`,
    );
  });

  it("links the pull request only, without a Closes line", async () => {
    expect(await line("**React:** a fix.", { pull: PULL, commit: COMMIT })).toBe(
      `- **React:** a fix (${PULL}).`,
    );
  });

  it("links the commit when there's no pull request", async () => {
    expect(await line("**React:** a fix.\n\nCloses #4", { commit: COMMIT })).toBe(
      `- **React:** a fix (${COMMIT}, closes ${ISSUE4}).`,
    );
  });

  it("ends a summary without a full stop with the links", async () => {
    expect(await line("**React:** a fix", { pull: PULL })).toBe(`- **React:** a fix (${PULL})`);
  });

  it("puts the links at the end of a summary's last line", async () => {
    expect(await line("**Book:** one.\nTwo.\n\nCloses #4", { pull: PULL })).toBe(
      `- **Book:** one.\n  Two (${PULL}, closes ${ISSUE4}).`,
    );
  });

  it("reads changelog-github's real template output (offline: no commit, no links)", async () => {
    const out = await changelog.getReleaseLine(
      { id: "a", summary: "**Book:** see #3.\nMore.\n\nCloses #4", releases: [] },
      "patch",
      { repo: REPO },
    );
    expect(out).toBe(
      `- **Book:** see [#3](https://github.com/${REPO}/issues/3).\n  More (closes ${ISSUE4}).`,
    );
  });

  it("says nothing about dependencies (the components bundle the core)", async () => {
    expect(await changelog.getDependencyReleaseLine([], [], { repo: REPO })).toBe("");
  });
});

/** A CHANGELOG as `changeset version` leaves it: the new section, type headings included. */
const generated = (groups) =>
  [
    "# @lassfar/sketchbook",
    "",
    "## 0.2.0",
    "",
    groups,
    "",
    "## 0.1.0",
    "",
    "The first release.",
    "",
    "- **Book:** pages.",
    "",
  ].join("\n");

const BULLET = `- ${FIX.slice(0, -1)} (${PULL}, closes ${ISSUE4}).`;

describe("houseStyle", () => {
  it("puts the summary first and takes the heading away", () => {
    const out = houseStyle(generated(`### Patch Changes\n\n${BULLET}`), "0.2.0", "A fix.");
    expect(out).toBe(generated(`A fix.\n\n${BULLET}`));
  });

  it("joins minor and patch bullets into one list, in their order", () => {
    const input = generated("### Minor Changes\n\n- One.\n- Two.\n\n### Patch Changes\n\n- Three.");
    expect(houseStyle(input, "0.2.0", "New.")).toBe(generated("New.\n\n- One.\n- Two.\n- Three."));
  });

  it("keeps a bullet's indented paragraph", () => {
    const input = generated("### Patch Changes\n\n- One.\n\n  More.\n- Two.");
    expect(houseStyle(input, "0.2.0", "")).toBe(generated("- One.\n\n  More.\n- Two."));
  });

  it("writes bullets only without a summary", () => {
    expect(houseStyle(generated("### Patch Changes\n\n- One."), "0.2.0", "")).toBe(
      generated("- One."),
    );
  });

  it("leaves a section already in the house style, and every other section", () => {
    expect(houseStyle(generated("A fix.\n\n- One."), "0.2.0", "Other.")).toBeNull();
    expect(houseStyle(generated("A fix.\n\n- One."), "0.1.0", "Other.")).toBeNull();
  });

  it("works on the last section of the file", () => {
    const input = "# p\n\n## 0.1.0\n\n### Patch Changes\n\n- One.\n";
    expect(houseStyle(input, "0.1.0", "First.")).toBe("# p\n\n## 0.1.0\n\nFirst.\n\n- One.\n");
  });

  it("fails without the version's section", () => {
    expect(() => houseStyle(generated("- One."), "9.9.9", "")).toThrow('no "## 9.9.9" section');
  });
});

describe("run", () => {
  let root;
  const silent = { log: () => {}, warn: () => {} };
  const setUp = (groups, summary) => {
    root = mkdtempSync(join(tmpdir(), "sb-changelog-"));
    mkdirSync(join(root, ".changeset"));
    mkdirSync(join(root, "packages", "core"), { recursive: true });
    writeFileSync(
      join(root, "packages", "core", "package.json"),
      JSON.stringify({ version: "0.2.0" }),
    );
    writeFileSync(join(root, "packages", "core", "CHANGELOG.md"), generated(groups));
    if (summary != null) writeFileSync(join(root, ".changeset", "release.txt"), summary);
  };
  const read = () => readFileSync(join(root, "packages", "core", "CHANGELOG.md"), "utf8");
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it("uses release.txt, deletes it, and a second run changes nothing", async () => {
    setUp(`### Patch Changes\n\n${BULLET}`, "A fix: the page stays put.\n");
    await run(root, silent);
    expect(read()).toBe(generated(`A fix: the page stays put.\n\n${BULLET}`));
    expect(existsSync(join(root, ".changeset", "release.txt"))).toBe(false);
    await run(root, silent);
    expect(read()).toBe(generated(`A fix: the page stays put.\n\n${BULLET}`));
  });

  it("warns and writes bullets only without release.txt", async () => {
    setUp("### Patch Changes\n\n- One.");
    const warnings = [];
    await run(root, { log: () => {}, warn: (m) => warnings.push(m) });
    expect(read()).toBe(generated("- One."));
    expect(warnings).toEqual([
      "packages/core/CHANGELOG.md → 0.2.0: no .changeset/release.txt, so bullets only",
    ]);
  });

  it("gives the summary to every package, and leaves an empty section alone", async () => {
    setUp(`### Patch Changes\n\n${BULLET}`, "A fix: the page stays put.\n");
    const other = join(root, "packages", "react");
    mkdirSync(other);
    writeFileSync(join(other, "package.json"), JSON.stringify({ version: "0.2.0" }));
    const empty = "# @lassfar/sketchbook-react\n\n## 0.2.0\n";
    writeFileSync(join(other, "CHANGELOG.md"), empty);
    await run(root, silent);
    expect(read()).toBe(generated(`A fix: the page stays put.\n\n${BULLET}`));
    expect(readFileSync(join(other, "CHANGELOG.md"), "utf8")).toBe(empty);
    expect(existsSync(join(root, ".changeset", "release.txt"))).toBe(false);
  });

  it("says so when release.txt is empty, and deletes it", async () => {
    setUp("### Patch Changes\n\n- One.", " \n");
    const warnings = [];
    await run(root, { log: () => {}, warn: (m) => warnings.push(m) });
    expect(read()).toBe(generated("- One."));
    expect(existsSync(join(root, ".changeset", "release.txt"))).toBe(false);
    expect(warnings).toEqual([
      "packages/core/CHANGELOG.md → 0.2.0: an empty .changeset/release.txt, so bullets only",
    ]);
  });
});
