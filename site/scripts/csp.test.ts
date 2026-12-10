/**
 * The Content Security Policy helpers. The expected hashes come from `openssl dgst -sha256
 * -binary | base64`, not from the function under test. Run: `npm test` in `site/`.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  contentSecurityPolicy,
  cspHash,
  decodeEntities,
  entityProblem,
  headersFile,
  inlineSources,
} from "./csp.ts";

test("cspHash: the browser's hash of the text", () => {
  assert.equal(cspHash("console.log(1)"), "'sha256-CihokcEcBW4atb/CW/XWsvWwbTjqwQlE9nj9ii5ww5M='");
  assert.equal(cspHash(""), "'sha256-47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU='");
});

test("cspHash: UTF-8 bytes (Starlight's theme script has a ⌘)", () => {
  assert.equal(cspHash("a⌘b"), "'sha256-9o7TUXh2P5Nw3GbWG/ThifNPQt0CPCshJBZMQXbyGBQ='");
});

test("cspHash: CRLF and CR count as LF, as the HTML parser reads them", () => {
  const lf = "'sha256-mrneJXaKwXIjXhGbdjYuzdrTOHj+mneSzd2+RyNvmoc='";
  assert.equal(cspHash("x\ny"), lf);
  assert.equal(cspHash("x\r\ny"), lf);
  assert.equal(cspHash("x\ry"), lf);
});

test("decodeEntities: the five Astro writes, and plain numeric ones", () => {
  assert.equal(decodeEntities("a&amp;b&quot;c&#39;d&#x27;e&lt;&gt;"), "a&b\"c'd'e<>");
  // Left as written (entityProblem reports them): an unknown name, a code point the browser
  // reads some other way.
  assert.equal(decodeEntities("&nbsp;&#0;&#x110000;&#150;"), "&nbsp;&#0;&#x110000;&#150;");
});

test("entityProblem: what decodeEntities can't decode as the browser does", () => {
  assert.equal(entityProblem("a&amp;b&#39;c"), null);
  assert.equal(entityProblem("1em&nbsp;"), "&nbsp;");
  assert.equal(entityProblem("&#x110000;"), "&#x110000;");
  assert.equal(entityProblem("&#xD800;"), "&#xD800;");
  assert.equal(entityProblem("&#150;"), "&#150;");
});

test("inlineSources: inline scripts, not external or JSON ones", () => {
  const html =
    '<script>one()</script><script type="module">two()</script>' +
    '<script src="/a.js"></script><script type="module" src=/b.js></script>' +
    '<script type="application/ld+json">{"a":1}</script>';
  assert.deepEqual(inlineSources(html).scripts, ["one()", "two()"]);
});

test("inlineSources: data-src is not src", () => {
  assert.deepEqual(inlineSources('<script data-src="x">three()</script>').scripts, ["three()"]);
});

test("inlineSources: markup inside an attribute value is not a tag", () => {
  // As on every demo page: the StackBlitz project's index.html in a form field.
  const html =
    '<input type="hidden" name="project[files][index.html]" value="<!doctype html>\n<html>' +
    "<body><script type=&quot;module&quot; src=&quot;/src/main.tsx&quot;></script>" +
    '<div style=&quot;color: red&quot;></div></body></html>\n"><p>after</p>';
  assert.deepEqual(inlineSources(html), { scripts: [], styles: [], problems: [] });
});

test("inlineSources: <style> blocks, then decoded style attributes", () => {
  const html =
    '<style>a{color:red}</style><p style="font: 1em &quot;Iowan&quot;">x</p>' +
    "<span style='--0:#fff'></span><i style=\"\"></i><b STYLE=margin:0></b>";
  assert.deepEqual(inlineSources(html).styles, [
    "a{color:red}",
    'font: 1em "Iowan"',
    "--0:#fff",
    "margin:0",
  ]);
});

test("inlineSources: code in a script or a comment is not read as tags", () => {
  const html =
    '<!-- <script>no()</script> --><script>if (a < b) x("<style>");</script>' +
    '<textarea><p style="no"></p></textarea>';
  const found = inlineSources(html);
  assert.deepEqual(found.scripts, ['if (a < b) x("<style>");']);
  assert.deepEqual(found.styles, []);
});

test("inlineSources: SVG files (their <style> counts)", () => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg"><style>text{fill:#342414}</style></svg>';
  assert.deepEqual(inlineSources(svg).styles, ["text{fill:#342414}"]);
});

test("inlineSources: inline handlers and javascript: URLs are problems", () => {
  const found = inlineSources(
    '<button onclick="go()">a</button><a href=" JavaScript:go()">b</a><a href="/ok">c</a>',
  );
  assert.equal(found.problems.length, 2);
  assert.match(found.problems[0]!, /onclick/);
  assert.match(found.problems[1]!, /href/);
  // Only where the browser follows it: a title or a meta value is text.
  assert.deepEqual(inlineSources('<a title="javascript: a word">x</a>').problems, []);
});

test("inlineSources: <!--> and <!---> are whole comments", () => {
  const found = inlineSources('<!--><script>a()</script><!---><p style="x:1"></p><!-- -->');
  assert.deepEqual(found.scripts, ["a()"]);
  assert.deepEqual(found.styles, ["x:1"]);
});

test("inlineSources: a style attribute with an entity it can't decode is a problem", () => {
  assert.match(inlineSources('<p style="a:&nbsp;">x</p>').problems[0]!, /&nbsp;/);
});

test("inlineSources: a start tag it can't read is a problem, not a skip", () => {
  assert.match(inlineSources('<i a="1"style="x">y</i>').problems[0]!, /unreadable tag/);
  assert.deepEqual(inlineSources("<p>a < b</p></p>").problems, []);
});

test("inlineSources: an SVG <style> with an entity, a comment or CDATA is a problem", () => {
  const css = "<style>text{font-family:&quot;A&quot;}</style>";
  assert.equal(inlineSources(`<svg>${css}</svg>`).problems.length, 1);
  assert.equal(inlineSources(css, { svg: true }).problems.length, 1);
  assert.equal(inlineSources(`<svg></svg>${css}`).problems.length, 0); // HTML: raw text
  assert.equal(inlineSources("<style>a{color:red}</style>", { svg: true }).problems.length, 0);
});

test("contentSecurityPolicy: hashes sorted and once, the site's directives", () => {
  const policy = contentSecurityPolicy({
    scripts: ["'sha256-b'", "'sha256-a'", "'sha256-b'"],
    styles: ["'sha256-c'"],
  });
  assert.match(policy, /script-src 'self' 'wasm-unsafe-eval' 'sha256-a' 'sha256-b'; /);
  assert.match(policy, /style-src 'self' 'unsafe-hashes' 'sha256-c'; /);
  assert.doesNotMatch(policy, /unsafe-inline/);
  for (const directive of [
    "default-src 'self'",
    "form-action https://stackblitz.com",
    "frame-ancestors 'self'",
    "object-src 'none'",
  ]) {
    assert.ok(policy.includes(directive), directive);
  }
});

test("headersFile: one rule for every path, one header per line", () => {
  const lines = headersFile("default-src 'self'; img-src 'self'").trimEnd().split("\n");
  assert.equal(lines[0], "/*");
  assert.equal(lines[1], "  Content-Security-Policy: default-src 'self'; img-src 'self'");
  assert.ok(lines.slice(1).every((line) => /^ {2}[A-Za-z-]+: \S/.test(line)));
  assert.ok(lines.includes("  X-Content-Type-Options: nosniff"));
});
