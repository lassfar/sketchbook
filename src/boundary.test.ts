/// <reference types="node" />
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

/**
 * What the package may load. It ships into anyone's project, so: nothing from the app around
 * it, no runtime dependencies (the core loads no package at all; the React entry loads React
 * only, the Angular entry Angular only), and nothing a bundler would have to guess at.
 *
 * The code is read with TypeScript's own parser, so strings, comments, JSX text and doc
 * examples are never mistaken for imports (nor hide one).
 */

const SRC = import.meta.dirname;

/**
 * Tests, stories and their helpers (`stories/` folders): never shipped, so they may load their
 * tools (vitest, Storybook…). The same files `tsconfig.build.json` leaves out.
 */
const DEV_ONLY = /\.(test|stories)\.tsx?$|(^|[\\/])stories[\\/]/;

const all = (readdirSync(SRC, { recursive: true }) as string[])
  .filter((f) => /\.(m?tsx?|css)$/.test(f))
  .map((f) => join(SRC, f));
const code = all.filter((f) => !f.endsWith(".css"));
const shipped = code.filter((f) => !DEV_ONLY.test(f));

/** A file's path from `src/`, with `/` on every system (Windows included). */
const name = (file: string) => relative(SRC, file).split(sep).join("/");

type Read = {
  /** Every module named: static and type imports, re-exports, `import("x")`, `import("x").T`. */
  specifiers: string[];
  /** What a bundler would have to guess at: `require`, a computed `import()`… */
  guesswork: string[];
};

const read = (file: string): Read => {
  const text = readFileSync(file, "utf8");
  const kind = file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const tree = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, kind);
  const specifiers: string[] = [];
  const guesswork: string[] = [];
  const isImportMeta = (node: ts.Node) =>
    ts.isMetaProperty(node) && node.keywordToken === ts.SyntaxKind.ImportKeyword;

  const visit = (node: ts.Node) => {
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      specifiers.push(node.moduleSpecifier.text);
    } else if (ts.isImportEqualsDeclaration(node)) {
      if (ts.isExternalModuleReference(node.moduleReference)) guesswork.push("import = require");
    } else if (ts.isImportTypeNode(node)) {
      const arg = node.argument;
      if (ts.isLiteralTypeNode(arg) && ts.isStringLiteral(arg.literal)) {
        specifiers.push(arg.literal.text);
      }
    } else if (ts.isCallExpression(node)) {
      const [arg] = node.arguments;
      if (node.expression.kind === ts.SyntaxKind.ImportKeyword) {
        if (arg && ts.isStringLiteral(arg)) specifiers.push(arg.text);
        else guesswork.push("a computed import()");
      } else if (ts.isIdentifier(node.expression) && node.expression.text === "require") {
        guesswork.push("require()");
      }
    } else if (
      ts.isNewExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === "URL" &&
      node.arguments?.some((a) => ts.isPropertyAccessExpression(a) && isImportMeta(a.expression))
    ) {
      guesswork.push("new URL(…, import.meta.url)");
    } else if (
      ts.isPropertyAccessExpression(node) &&
      isImportMeta(node.expression) &&
      node.name.text.startsWith("glob")
    ) {
      guesswork.push("import.meta.glob");
    }
    ts.forEachChild(node, visit);
  };
  visit(tree);
  return { specifiers, guesswork };
};

const isLocal = (spec: string) => spec.startsWith(".");

/** A relative import's file (`./x`, `./x.ts`, or the ESM-style `./x.js` for `x.ts`), or null. */
const resolveLocal = (from: string, spec: string) => {
  const base = join(dirname(from), spec);
  const candidates = [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    join(base, "index.ts"),
    join(base, "index.tsx"),
  ];
  if (/\.js$/.test(base)) candidates.push(base.replace(/\.js$/, ".ts"), `${base.slice(0, -3)}.tsx`);
  return candidates.find((file) => existsSync(file) && statSync(file).isFile()) ?? null;
};

/** Every file an entry reaches, and every package they load. */
const walk = (entry: string) => {
  const files = new Set<string>();
  const packages = new Set<string>();
  const visit = (file: string) => {
    if (files.has(file)) return;
    files.add(file);
    for (const spec of read(file).specifiers) {
      if (!isLocal(spec)) packages.add(spec);
      else {
        const next = resolveLocal(file, spec);
        if (next) visit(next);
      }
    }
  };
  visit(join(SRC, entry));
  return { files: [...files].map(name), packages: [...packages] };
};

describe("the package's boundary", () => {
  it("finds the package's files", () => {
    expect(shipped.map(name)).toEqual(expect.arrayContaining(["index.ts", "react/index.ts"]));
  });

  it("loads nothing from the app and stays inside its own folder", () => {
    for (const file of code) {
      for (const spec of read(file).specifiers) {
        expect(spec.startsWith("#"), `${name(file)} loads ${spec}`).toBe(false);
        if (!isLocal(spec)) continue;
        const target = resolveLocal(file, spec);
        expect(target, `${name(file)}: ${spec} isn't a file`).not.toBeNull();
        expect(relative(SRC, target!).startsWith(".."), `${name(file)} leaves: ${spec}`).toBe(
          false,
        );
      }
    }
  });

  it("only loads plain static paths in what it ships", () => {
    for (const file of shipped) {
      expect(read(file).guesswork, `${name(file)} uses`).toEqual([]);
    }
  });

  it("has a core that loads no package and never reaches the React entry", () => {
    const core = walk("index.ts");
    expect(core.packages).toEqual([]);
    expect(core.files.filter((f) => f.startsWith("react/"))).toEqual([]);
  });

  it("has an Angular entry that loads Angular only", () => {
    const angular = walk("angular/index.ts");
    expect(angular.packages.sort()).toEqual(["@angular/common", "@angular/core"]);
    expect(angular.files.filter((f) => f.startsWith("react/"))).toEqual([]);
  });

  it("has shared browser code that loads no package, only the core, and is no entry", () => {
    for (const file of shipped.map(name).filter((f) => f.startsWith("browser/"))) {
      const shared = walk(file);
      expect(shared.packages, file).toEqual([]);
      expect(
        shared.files.filter((f) => !/^(browser|core)\//.test(f)),
        file,
      ).toEqual([]);
    }
    const { exports } = JSON.parse(readFileSync(join(SRC, "../package.json"), "utf8"));
    expect(JSON.stringify(exports)).not.toContain("browser");
  });

  it("has a React entry that loads React only", () => {
    const react = walk("react/index.ts");
    expect(react.packages.filter((p) => p !== "react" && p !== "react/jsx-runtime")).toEqual([]);
  });

  it("ships CSS as it is: no @import, no url()", () => {
    for (const file of all.filter((f) => f.endsWith(".css"))) {
      const text = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
      expect(/@import\b/.test(text), `${name(file)} uses @import`).toBe(false);
      expect(/\burl\(/.test(text), `${name(file)} uses url()`).toBe(false);
    }
  });
});
