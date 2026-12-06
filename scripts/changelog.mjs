/**
 * The changelog plugin for Changesets (`.changeset/config.json`): one bullet per changeset, in the
 * house style, with its links at the end:
 *
 *   - **Styles:** what changed ([#5](…/pull/5), closes [#4](…/issues/4)).
 *
 * The links come from `@changesets/changelog-github` (asked through its `template` option, so no
 * other dependency talks to GitHub): the pull request, or the commit when there's none. A
 * changeset whose last line is `Closes #4` gets "closes #4" in them instead of in its text.
 *
 * Changesets still puts a `### Patch Changes` heading above the bullets (it's fixed in its core):
 * `changelog-section.mjs` takes it away after `changeset version`, and adds the summary line.
 */
import github from "@changesets/changelog-github";

/** Between the template's fields: a control character that never appears in a summary. */
const SEP = "\u001f";

/** A last line `Closes #4` (any case, an optional full stop), after the summary's text. */
const CLOSES = /(?:^|\n)[ \t]*closes #([1-9]\d*)\.?[ \t]*$/i;

/**
 * A changeset's summary without its `Closes #N` line, and the issue it closes (or null). A
 * summary that is only that line keeps it as its text: a bullet is never empty.
 */
export function splitCloses(summary) {
  const text = summary.trimEnd();
  const found = CLOSES.exec(text);
  const rest = found ? text.slice(0, found.index).trimEnd() : "";
  if (!found || rest === "") return { summary: text, closes: null };
  return { summary: rest, closes: Number(found[1]) };
}

/** A line the links can't follow: a code fence, a table row or an HTML tag. */
const NOT_PROSE = /^\s*(?:```|~~~|\||<)/;

/**
 * The bullet: the summary's lines, then the links in parentheses at the end of the last one,
 * before its full stop (or on a line of their own after a code fence, a table or HTML). `link`
 * is the pull request's (or the commit's) markdown link, or "".
 */
export function formatLine({ text, link, closes, issueUrl }) {
  const lines = text.split("\n").map((line) => line.trimEnd());
  while (lines.length > 1 && lines.at(-1) === "") lines.pop();
  const refs = [link, closes == null ? "" : `closes [#${closes}](${issueUrl(closes)})`];
  const parens = refs.filter(Boolean).join(", ");
  const last = lines.at(-1);
  if (parens && NOT_PROSE.test(last)) lines.push("", `  (${parens})`);
  else if (parens) {
    lines[lines.length - 1] = last.endsWith(".")
      ? `${last.slice(0, -1)} (${parens}).`
      : `${last} (${parens})`;
  }
  return `- ${lines.join("\n")}`;
}

/** The plugin, over a `changelog-github` (the real one, or a stand-in in the tests). */
export function createChangelog(base = github) {
  return {
    getReleaseLine: async (changeset, type, options) => {
      const { summary, closes } = splitCloses(changeset.summary);
      const out = await base.getReleaseLine({ ...changeset, summary }, type, {
        ...options,
        template: `{pull}${SEP}{commit}${SEP}{summary}`,
      });
      const [pull, commit, text] = out.split(SEP);
      const server = process.env.GITHUB_SERVER_URL || "https://github.com";
      const repo = options?.repo || process.env.GITHUB_REPOSITORY;
      return formatLine({
        text,
        link: pull || commit,
        closes,
        issueUrl: (n) => `${server}/${repo}/issues/${n}`,
      });
    },
    // One package, no dependents: nothing to say, as changelog-github says it.
    getDependencyReleaseLine: (changesets, dependencies, options) =>
      base.getDependencyReleaseLine(changesets, dependencies, options),
  };
}

export default createChangelog();
