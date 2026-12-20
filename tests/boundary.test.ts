/// <reference types="node" />
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

/**
 * What the packages may load. They ship into anyone's project, so: nothing from the app around
 * them, no runtime dependencies (the core loads no package at all; the React component loads
 * React only, the Angular one Angular only), and nothing a bundler would have to guess at. Each
 * package reaches only the ones below it: the components the shared browser code and the core,
 * the browser code the core, the core nothing.
 *
 * The code is read with TypeScript's own parser, so strings, comments, JSX text and doc
 * examples are never mistaken for imports (nor hide one).
 */

const SRC = join(import.meta.dirname, "..", "packages");

/** What each package's code may reach, besides itself. */
const BELOW: Record<string, string[]> = {
  core: [],
  browser: ["core"],
  react: ["browser", "core"],
  angular: ["browser", "core"],
};

/**
 * Tests, stories and their helpers (`stories/` folders): never shipped, so they may load their
 * tools (vitest, Storybook…). The same files `tsconfig.build.json` leaves out.
 */
const DEV_ONLY = /\.(test|stories)\.tsx?$|(^|[\\/])stories[\\/]/;

const all = (readdirSync(SRC, { recursive: true }) as string[])
  .filter((f) => /\.(m?tsx?|css)$/.test(f) && !/(^|[\\/])(node_modules|dist)[\\/]/.test(f))
  .filter((f) => !/^[^\\/]+[\\/]tsdown\.config\.ts$/.test(f))
  .map((f) => join(SRC, f));
const code = all.filter((f) => !f.endsWith(".css"));
const shipped = code.filter((f) => !DEV_ONLY.test(f));

/** A file's path from `packages/`, with `/` on every system (Windows included). */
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

/** The package a file belongs to: its folder in `packages/`. */
const packageOf = (file: string) => name(file).split("/")[0]!;

describe("the packages' boundaries", () => {
  it("finds the packages' files", () => {
    expect(shipped.map(name)).toEqual(
      expect.arrayContaining([
        "core/src/index.ts",
        "react/src/index.ts",
        "angular/src/index.ts",
        "browser/src/stage.ts",
      ]),
    );
  });

  it("loads nothing from the app, and reaches only the packages below its own", () => {
    for (const file of code) {
      const own = packageOf(file);
      for (const spec of read(file).specifiers) {
        expect(spec.startsWith("#"), `${name(file)} loads ${spec}`).toBe(false);
        // Not a package's own code: the Angular stories load their demo app, compiled into the cache.
        if (!isLocal(spec) || spec.includes("/node_modules/")) continue;
        const target = resolveLocal(file, spec);
        expect(target, `${name(file)}: ${spec} isn't a file`).not.toBeNull();
        expect(relative(SRC, target!).startsWith(".."), `${name(file)} leaves: ${spec}`).toBe(
          false,
        );
        const reached = packageOf(target!);
        if (reached === own || DEV_ONLY.test(name(file))) continue;
        expect(BELOW[own], `${name(file)} reaches ${reached}`).toContain(reached);
      }
    }
  });

  it("only loads plain static paths in what it ships", () => {
    for (const file of shipped) {
      expect(read(file).guesswork, `${name(file)} uses`).toEqual([]);
    }
  });

  it("has a core that loads no package and stays in its own folder", () => {
    const core = walk("core/src/index.ts");
    expect(core.packages).toEqual([]);
    expect(core.files.filter((f) => !f.startsWith("core/"))).toEqual([]);
  });

  it("has an Angular component that loads its Angular peers only", () => {
    const entry = walk("angular/src/index.ts");
    expect(entry.files.filter((f) => f.startsWith("react/"))).toEqual([]);
    expect(entry.packages.sort()).toEqual(["@angular/common", "@angular/core"]);
  });

  it("has a React component that loads React only", () => {
    const react = walk("react/src/index.ts");
    expect(react.files.filter((f) => f.startsWith("angular/"))).toEqual([]);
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
