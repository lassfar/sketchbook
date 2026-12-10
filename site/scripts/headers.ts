/**
 * After the build: write `dist/_headers`, the security headers Netlify sends with every file.
 * The Content Security Policy allows exactly the inline scripts and styles the built pages and
 * SVG files hold, by hash (`csp.ts`). Fails the build on what a hash can't allow (an inline event
 * handler, a `javascript:` URL), on markup it can't be sure to hash as the browser does, on a
 * policy too long for a header, and on a `_headers` file already there (one in `public/` would be
 * replaced without a word). Run: the build's last step.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { contentSecurityPolicy, cspHash, headersFile, inlineSources } from "./csp.ts";

const dist = fileURLToPath(new URL("../dist/", import.meta.url));
const out = join(dist, "_headers");
// Under common proxy limits (8 kB a header) with room to spare; past it, split the rule by page
// or allow inline styles.
const MAX_POLICY = 7500;

/** Every file under `dir`. */
function allFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? allFiles(path) : [path];
  });
}

if (existsSync(out)) {
  console.error(`${relative(dist, out)} already exists: the headers are written here, at build.`);
  process.exit(1);
}

const scripts = new Set<string>();
const styles = new Set<string>();
const problems: string[] = [];
const files = allFiles(dist).filter((file) => /\.(html|svg)$/.test(file));
for (const file of files) {
  const found = inlineSources(readFileSync(file, "utf8"), { svg: file.endsWith(".svg") });
  for (const text of found.scripts) scripts.add(cspHash(text));
  for (const text of found.styles) styles.add(cspHash(text));
  for (const problem of found.problems) problems.push(`${relative(dist, file)}: ${problem}`);
}

if (problems.length) {
  console.error(`Can't be allowed by hash (${problems.length}):\n${problems.join("\n")}`);
  process.exit(1);
}
const policy = contentSecurityPolicy({ scripts: [...scripts], styles: [...styles] });
if (policy.length > MAX_POLICY) {
  console.error(`The policy is ${policy.length} characters, over ${MAX_POLICY}.`);
  process.exit(1);
}
writeFileSync(out, headersFile(policy));
console.log(
  `Headers: ${scripts.size} script and ${styles.size} style hashes from ${files.length} files, ` +
    `policy ${policy.length} characters.`,
);
