/**
 * Pure helpers for the generated pages: slicing the README, rewriting its links for the site, and
 * checking the core's reference. No file system and no network, so they're tested on their own
 * (`lib.test.ts`).
 */

/** The repository, for links to files the site doesn't show (CONTRIBUTING, LICENSE). */
const REPO = "https://github.com/lassfar/sketchbook";

/** Where each README section lives on the site. A README link to `#anchor` goes there. */
export const README_ANCHORS: Readonly<Record<string, string>> = {
  install: "/getting-started/",
  "quick-start": "/getting-started/",
  "pages-and-covers": "/guides/pages-and-covers/",
  props: "/reference/component/#props",
  "right-to-left-books": "/reference/component/#right-to-left-books",
  handle: "/reference/component/#handle",
  state: "/reference/component/#state",
  "your-own-controls": "/guides/your-own-controls/",
  sizing: "/guides/sizing/",
  styling: "/reference/css-variables/",
  settings: "/reference/settings/",
  interaction: "/reference/component/#interaction",
  accessibility: "/guides/accessibility/",
  "reduced-motion": "/guides/accessibility/#reduced-motion",
  "server-rendering": "/guides/nextjs/",
  "browser-support": "/reference/compatibility/#browser-support",
  "known-limits": "/reference/compatibility/#known-limits",
  "how-it-works": "/how-it-works/",
  "without-react": "/reference/core/",
  angular: `${REPO}#angular`,
  stability: "/reference/compatibility/#stability",
  contributing: `${REPO}/blob/main/CONTRIBUTING.md`,
  license: `${REPO}/blob/main/LICENSE`,
};

/** Where a Markdown file came from in the repository: `README.md`, or a file in `docs/`. */
export type Source = "README.md" | "CHANGELOG.md" | "docs/core.md" | "docs/how-it-works.md";

/**
 * A `## ` section of `markdown`, from its heading to the next one: the same rule as the README
 * test (`src/docs.test.ts`). Throws if the heading isn't there, so a renamed section fails the
 * build instead of leaving a page empty.
 */
export function section(markdown: string, heading: string, keepHeading = true): string {
  const marker = `\n## ${heading}\n`;
  const start = markdown.indexOf(marker);
  if (start < 0) throw new Error(`No "## ${heading}" section in the README`);
  const end = markdown.indexOf("\n## ", start + 1);
  const text = markdown.slice(
    keepHeading ? start + 1 : start + marker.length,
    end < 0 ? undefined : end,
  );
  return text.trim() + "\n";
}

/** A file's first-line `# Title`, and the rest. Throws if the file doesn't start with one. */
export function splitTitle(markdown: string): { title: string; body: string } {
  const match = /^# (.+)\n/.exec(markdown);
  if (!match) throw new Error("The file doesn't start with a `# ` title");
  return { title: match[1]!.trim(), body: markdown.slice(match[0].length).trim() + "\n" };
}

/** Whether `href` leaves the site: a scheme (`https:`, `mailto:`) or `//host`. */
const isExternal = (href: string) => /^[a-z][a-z\d+.-]*:/i.test(href) || href.startsWith("//");

/** A repository path, resolved from the folder of `from` (`docs/` or the root). */
function resolvePath(path: string, from: Source): string {
  const parts = (from.startsWith("docs/") ? ["docs"] : []).concat(path.split("/"));
  const out: string[] = [];
  for (const part of parts) {
    if (part === "..") out.pop();
    else if (part !== "." && part !== "") out.push(part);
  }
  return out.join("/");
}

/** The site URL for a README anchor; throws for one the site has no place for. */
function readmeAnchor(anchor: string, href: string, from: Source): string {
  const url = README_ANCHORS[anchor];
  if (!url) throw new Error(`Unknown README anchor "#${anchor}" (link "${href}" in ${from})`);
  return url;
}

/** The site URL for one link target found in `from`. Throws for a target the site can't show. */
export function siteUrl(href: string, from: Source): string {
  if (isExternal(href)) return href;
  const hashAt = href.indexOf("#");
  const path = hashAt < 0 ? href : href.slice(0, hashAt);
  const hash = hashAt < 0 ? "" : href.slice(hashAt + 1);

  // A link within the same file: the README's sections live on several pages; another file keeps
  // its own headings on its page.
  if (path === "") return from === "README.md" ? readmeAnchor(hash, href, from) : href;

  const target = resolvePath(path, from);
  const withHash = (url: string) => (hash ? `${url}#${hash}` : url);
  switch (target) {
    case "README.md":
      return hash ? readmeAnchor(hash, href, from) : "/";
    case "docs/core.md":
      return withHash("/reference/core/");
    case "docs/how-it-works.md":
      return withHash("/how-it-works/");
    case "docs/fold.svg":
      return "/generated/fold.svg";
    case "CHANGELOG.md":
      return withHash("/changelog/");
    case "CONTRIBUTING.md":
    case "LICENSE":
      return withHash(`${REPO}/blob/main/${target}`);
    default:
      throw new Error(`Unknown link "${href}" in ${from}: the site has no page for it`);
  }
}

/**
 * Every Markdown link and image in `markdown`, pointed at the site. Code (fenced blocks and inline
 * spans) is left as it is: it may hold text that looks like a link. Throws on a link the site
 * can't show.
 */
export function rewriteLinks(markdown: string, from: Source): string {
  return markdown
    .split(/(```[\s\S]*?```|`[^`\n]*`)/g)
    .map((part) =>
      part.startsWith("`")
        ? part
        : part.replace(
            /\]\((<[^>]+>|[^)\s]+)((?:\s+"[^"]*")?)\)/g,
            (_all, target: string, title: string) => {
              const bare = target.startsWith("<") ? target.slice(1, -1) : target;
              return `](${siteUrl(bare, from)}${title})`;
            },
          ),
    )
    .join("");
}

/** Whether a table in `markdown` has a row for `name`: `| \`name\``, or `| \`name(…)`. */
const hasRow = (markdown: string, name: string) =>
  markdown.includes(`| \`${name}\``) || markdown.includes(`| \`${name}(`);

/** The exports of the core with no row in `core.md`'s reference tables. */
export function missingCoreRows(exportNames: readonly string[], coreMd: string): string[] {
  return exportNames.filter((name) => !hasRow(coreMd, name));
}

/** A page's frontmatter: Starlight's title, description, and its sidebar label and order. */
export function frontmatter(page: {
  title: string;
  description: string;
  order?: number;
  label?: string;
}): string {
  const lines = [
    "---",
    `title: ${JSON.stringify(page.title)}`,
    `description: ${JSON.stringify(page.description)}`,
  ];
  if (page.order !== undefined || page.label !== undefined) lines.push("sidebar:");
  if (page.label !== undefined) lines.push(`  label: ${JSON.stringify(page.label)}`);
  if (page.order !== undefined) lines.push(`  order: ${page.order}`);
  lines.push("---", "");
  return lines.join("\n");
}
