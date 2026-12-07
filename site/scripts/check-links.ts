/**
 * After the build: every internal link and source in the built site leads somewhere. For each
 * `href` and `src` in `dist/**\/*.html` that stays on the site, the file must exist and its
 * `#anchor`, if any, must be an `id` on that page. External links are skipped (the build must not
 * depend on other sites). Exits with a list of what's broken. Run: the build's last step.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, posix, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const dist = fileURLToPath(new URL("../dist/", import.meta.url));

/** Every file under `dir`. */
function allFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? allFiles(path) : [path];
  });
}

/** The few entities Astro writes inside attribute values. */
const decode = (value: string) =>
  value
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");

// The files as written, case included: macOS ignores case on disk, Netlify's Linux doesn't, so a
// lookup in this set fails here exactly as it would there.
const files = new Set(allFiles(dist));
const pages = [...files].filter((file) => file.endsWith(".html"));
const ids = new Map<string, Set<string>>();
for (const file of pages) {
  const html = readFileSync(file, "utf8");
  ids.set(file, new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => decode(m[1]!))));
}

/** The built file a site path points to, or `null`: `/a/` → `a/index.html`, `/a` → `a` or `a/index.html`. */
function fileFor(sitePath: string): string | null {
  const path = join(dist, decodeURIComponent(sitePath));
  const candidates = sitePath.endsWith("/")
    ? [join(path, "index.html")]
    : [path, join(path, "index.html"), `${path}.html`];
  return candidates.find((c) => files.has(c)) ?? null;
}

const broken: string[] = [];
for (const file of pages) {
  const html = readFileSync(file, "utf8");
  const pagePath = "/" + relative(dist, file).split(sep).join("/");
  for (const match of html.matchAll(/\s(?:href|src)="([^"]*)"/g)) {
    const raw = decode(match[1]!);
    if (!raw || /^[a-z][a-z\d+.-]*:/i.test(raw) || raw.startsWith("//")) continue;
    const [beforeHash, hash = ""] = raw.split("#", 2) as [string, string?];
    const pathPart = beforeHash.split("?")[0]!;
    const target = pathPart
      ? fileFor(pathPart.startsWith("/") ? pathPart : posix.join(posix.dirname(pagePath), pathPart))
      : file;
    const where = `${pagePath}: ${raw}`;
    if (!target) {
      broken.push(`${where} (no such file)`);
      continue;
    }
    if (hash && target.endsWith(".html") && !ids.get(target)?.has(decodeURIComponent(hash))) {
      broken.push(`${where} (no #${hash} on that page)`);
    }
  }
}

if (broken.length) {
  console.error(`Broken links (${broken.length}):\n${[...new Set(broken)].join("\n")}`);
  process.exit(1);
}
console.log(`Links: every internal link in ${pages.length} pages resolves.`);
