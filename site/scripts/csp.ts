/**
 * Pure helpers for the site's Content Security Policy: find what a built page runs or styles
 * inline, hash it as the browser does, and write Netlify's `_headers` file. The build's last step
 * (`headers.ts`) runs them on `dist/`, so a Starlight, Astro or demo change is hashed again at the
 * next build and nothing is kept by hand. No file system here: tested on their own (`csp.test.ts`).
 */
import { createHash } from "node:crypto";

/** What a page runs and styles inline, and what a policy can't allow by hash. */
export interface InlineSources {
  /** The text of each inline `<script>` (no `src`, not JSON data). */
  scripts: string[];
  /** The text of each `<style>` block, then each `style` attribute's decoded value. */
  styles: string[];
  /** Inline event handlers (`onclick=`) and `javascript:` URLs: the build fails on any. */
  problems: string[];
}

const NAMED: Readonly<Record<string, string>> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
};

const ENTITY = /&(#x[\da-f]+|#\d+|[a-z]+);/gi;

/** A numeric entity's code point, or `null` where the browser reads it some other way. */
function codePoint(entity: string): number | null {
  const hex = entity[1] === "x" || entity[1] === "X";
  const n = parseInt(entity.slice(hex ? 2 : 1), hex ? 16 : 10);
  const special =
    n === 0 || n > 0x10ffff || (n >= 0xd800 && n <= 0xdfff) || (n >= 0x80 && n <= 0x9f);
  return special ? null : n;
}

/**
 * An attribute value as the browser reads it: entities decoded. Only the five Astro writes and
 * plain numeric ones; anything else is left as it is, and `entityProblem` reports it.
 */
export function decodeEntities(value: string): string {
  return value.replace(ENTITY, (match, entity: string) => {
    if (entity[0] !== "#") return NAMED[entity.toLowerCase()] ?? match;
    const n = codePoint(entity);
    return n === null ? match : String.fromCodePoint(n);
  });
}

/** An entity `decodeEntities` can't decode as the browser does, or `null`. */
export function entityProblem(value: string): string | null {
  for (const [match, entity] of value.matchAll(ENTITY)) {
    if (entity![0] === "#" ? codePoint(entity!) === null : !(entity!.toLowerCase() in NAMED)) {
      return match;
    }
  }
  return null;
}

// A start tag, its attributes consumed whole (quoted values may hold `<` and `>`), and one
// attribute inside it.
const START_TAG =
  /<([a-zA-Z][^\s/>]*)((?:\s+[^\s"'>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*)\s*\/?>/y;
const ATTRIBUTE = /([^\s"'>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
// Attributes a browser follows as a URL: where a `javascript:` URL would run.
const URL_ATTRIBUTES = new Set(["href", "src", "action", "formaction", "xlink:href"]);
// Elements whose content is raw text, not markup.
const RAW_TEXT = new Set(["script", "style", "textarea"]);

/** The attributes of a start tag, names lower-cased: values as written, and decoded. */
function attributes(source: string): Map<string, { raw: string; value: string }> {
  const found = new Map<string, { raw: string; value: string }>();
  for (const m of source.matchAll(ATTRIBUTE)) {
    const name = m[1]!.toLowerCase();
    const raw = m[2] ?? m[3] ?? m[4] ?? "";
    if (!found.has(name)) found.set(name, { raw, value: decodeEntities(raw) });
  }
  return found;
}

/**
 * Everything `html` (a page, or an SVG file with `svg: true`) runs or styles inline. A small
 * scanner, not a regex over the whole text: comments are skipped, raw-text elements are read to
 * their end tag, and attribute values are consumed whole, so markup inside an attribute (a demo's
 * `index.html` in a form field) or inside a code sample is never taken for a tag. Where it can't
 * be sure to hash what the browser hashes, it reports a problem instead of guessing.
 */
export function inlineSources(html: string, { svg = false } = {}): InlineSources {
  const scripts: string[] = [];
  const blocks: string[] = [];
  const attrs: string[] = [];
  const problems: string[] = [];
  let svgDepth = svg ? 1 : 0; // inside SVG, a <style>'s text is parsed, not raw
  let i = 0;
  while ((i = html.indexOf("<", i)) >= 0) {
    if (html.startsWith("<!--", i)) {
      // `<!-->` and `<!--->` are whole (empty) comments.
      const short = /^<!---?>?/.exec(html.slice(i, i + 6))![0];
      if (short.endsWith(">")) {
        i += short.length;
        continue;
      }
      const end = html.indexOf("-->", i + 4);
      i = end < 0 ? html.length : end + 3;
      continue;
    }
    START_TAG.lastIndex = i;
    const tag = START_TAG.exec(html);
    if (!tag) {
      // `</end>`, `<!DOCTYPE>`, `<![CDATA[`, a stray `<`, or a start tag this scanner can't read.
      if (/^<\/svg[\s>]/i.test(html.slice(i, i + 6))) svgDepth = Math.max(0, svgDepth - 1);
      else if (/^<[a-z]/i.test(html.slice(i, i + 2))) {
        problems.push(`an unreadable tag: ${html.slice(i, i + 40)}…`);
      }
      i += 1;
      continue;
    }
    i = START_TAG.lastIndex;
    const name = tag[1]!.toLowerCase();
    if (name === "svg" && !tag[0].endsWith("/>")) svgDepth += 1;
    const found = attributes(tag[2]!);
    for (const [attr, { value }] of found) {
      if (/^on[a-z]+$/.test(attr)) problems.push(`<${name} ${attr}=…>`);
      if (URL_ATTRIBUTES.has(attr) && /^\s*javascript:/i.test(value))
        problems.push(`<${name} ${attr}="${value.slice(0, 40)}">`);
    }
    const style = found.get("style");
    if (style?.value.trim()) {
      const odd = entityProblem(style.raw);
      if (odd) problems.push(`<${name} style> with ${odd}`);
      attrs.push(style.value);
    }
    if (!RAW_TEXT.has(name)) continue;
    const endTag = new RegExp(`</${name}`, "gi");
    endTag.lastIndex = i;
    const close = endTag.exec(html)?.index ?? -1;
    const text = html.slice(i, close < 0 ? html.length : close);
    i = close < 0 ? html.length : close;
    if (name === "style") {
      if (svgDepth > 0 && /&|<!--|<!\[CDATA\[/.test(text)) {
        problems.push("an SVG <style> with an entity, a comment or CDATA");
      }
      blocks.push(text);
    } else if (
      name === "script" &&
      !found.has("src") &&
      !/json/i.test(found.get("type")?.value ?? "")
    ) {
      scripts.push(text);
    }
  }
  return { scripts, styles: [...blocks, ...attrs], problems };
}

/** A CSP source for `text`: `'sha256-…'` of its UTF-8 bytes, line ends as the browser sees them. */
export function cspHash(text: string): string {
  const digest = createHash("sha256").update(text.replace(/\r\n?/g, "\n"), "utf8").digest("base64");
  return `'sha256-${digest}'`;
}

/** Sorted, without duplicates: the same build always writes the same file. */
const unique = (values: Iterable<string>) => [...new Set(values)].sort();

/**
 * The policy for the whole site. Scripts and styles are allowed by hash only (`'unsafe-hashes'`
 * lets a hash allow a `style` attribute too); Pagefind compiles WebAssembly
 * (`'wasm-unsafe-eval'`) and runs a worker; the demos post to StackBlitz.
 */
export function contentSecurityPolicy(hashes: { scripts: string[]; styles: string[] }): string {
  return [
    "default-src 'self'",
    ["script-src 'self' 'wasm-unsafe-eval'", ...unique(hashes.scripts)].join(" "),
    ["style-src 'self' 'unsafe-hashes'", ...unique(hashes.styles)].join(" "),
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self'",
    "worker-src 'self'",
    "form-action https://stackblitz.com",
    "frame-ancestors 'self'",
    "base-uri 'self'",
    "object-src 'none'",
  ].join("; ");
}

/**
 * Netlify's `_headers` file: one rule for every path (pages, and the scripts too, since the
 * Pagefind worker runs under its own response's policy). One header per line.
 */
export function headersFile(policy: string): string {
  return [
    "/*",
    `  Content-Security-Policy: ${policy}`,
    "  X-Content-Type-Options: nosniff",
    "  Referrer-Policy: strict-origin-when-cross-origin",
    "  Permissions-Policy: camera=(), microphone=(), geolocation=()",
    "",
  ].join("\n");
}
