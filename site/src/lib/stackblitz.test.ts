/** The StackBlitz project of a demo. Run: `npm test` in `site/`. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { demoFiles, formFields, stackblitzProject, TOOLING, variantRender } from "./stackblitz.ts";

const versions = {
  sketchbook: "0.1.1",
  react: "19.3.1",
  reactDom: "19.3.1",
  typesReact: "19.3.3",
  typesReactDom: "19.3.0",
};
const source =
  '"use client";\n\nimport { words } from "./words.tsx";\n\nexport default function Demo() {\n  return <p>{words}</p>;\n}\n';
const words = 'export const words = "Hi";\n';
const files = [
  { name: "Demo.tsx", text: source },
  { name: "words.tsx", text: words },
];
const project = stackblitzProject({
  name: "basic",
  title: "A <first> book",
  description: "A small diary.",
  files,
  css: ".demo { padding: 1rem; }\n",
  versions,
});

test("the demo's own files, unchanged, under src/", () => {
  assert.equal(project.files["src/Demo.tsx"], source);
  assert.equal(project.files["src/words.tsx"], words);
  assert.equal(project.files["src/demo.css"], ".demo { padding: 1rem; }\n");
});

test("a demo without Demo.tsx throws", () => {
  assert.throws(
    () =>
      stackblitzProject({ name: "x", title: "X", description: "", files: [], css: "", versions }),
    /No Demo\.tsx/,
  );
});

test("demoFiles: the demo's own files, Demo.tsx first, then by name", () => {
  const all = {
    "../demos/basic/Demo.tsx": "basic",
    "../demos/theming/pages.tsx": "pages",
    "../demos/theming/Demo.tsx": "demo",
    "../demos/theming/covers.tsx": "covers",
  };
  assert.deepEqual(demoFiles(all, "theming"), [
    { name: "Demo.tsx", text: "demo" },
    { name: "covers.tsx", text: "covers" },
    { name: "pages.tsx", text: "pages" },
  ]);
  assert.deepEqual(demoFiles(all, "basic"), [{ name: "Demo.tsx", text: "basic" }]);
  assert.throws(() => demoFiles(all, "layout"), /No demo file for "layout"/);
});

test("package.json pins the installed package and the site's React", () => {
  const pkg = JSON.parse(project.files["package.json"]!) as {
    dependencies: Record<string, string>;
    devDependencies: Record<string, string>;
    scripts: Record<string, string>;
  };
  assert.equal(pkg.dependencies["@lassfar/sketchbook"], "0.1.1");
  assert.equal(pkg.dependencies.react, "19.3.1");
  assert.equal(pkg.devDependencies.vite, TOOLING.vite);
  assert.equal(pkg.devDependencies["@vitejs/plugin-react"], TOOLING.pluginReact);
  assert.equal(pkg.scripts.dev, "vite");
});

test("main.tsx renders the default export; index.html escapes the title", () => {
  assert.match(project.files["src/main.tsx"]!, /import Demo from "\.\/Demo\.tsx";/);
  assert.match(project.files["index.html"]!, /<title>Sketchbook: A &lt;first&gt; book<\/title>/);
});

test("form fields: title, description, the node template, one field per file", () => {
  const fields = new Map(formFields(project));
  assert.equal(fields.get("project[title]"), "Sketchbook: A <first> book");
  assert.equal(fields.get("project[template]"), "node");
  assert.equal(fields.get("project[files][src/Demo.tsx]"), source);
  assert.equal(fields.get("project[files][src/words.tsx]"), words);
  assert.equal(
    [...fields.keys()].filter((k) => k.startsWith("project[files]")).length,
    Object.keys(project.files).length,
  );
});

const variants = {
  entry: "Book.tsx",
  prop: "template",
  shared: ["drawing.tsx"],
  items: [
    ["kraft", "Kraft"],
    ["riso", "Riso"],
  ],
} as const;

test("variantRender: main.tsx imports the entry and the variant, and renders it", () => {
  assert.deepEqual(variantRender(variants, "riso"), {
    imports: 'import Book from "./Book.tsx";\nimport { riso } from "./riso.tsx";',
    element: "<Book template={riso} />",
  });
});

test("a variant's project: only its own files, and main.tsx renders it", () => {
  const files = [
    { name: "Book.tsx", text: "book" },
    { name: "drawing.tsx", text: "drawing" },
    { name: "riso.tsx", text: "riso" },
  ];
  const riso = stackblitzProject({
    name: "theming-riso",
    title: "Templates: Riso",
    description: "",
    files,
    css: "",
    versions,
    render: variantRender(variants, "riso"),
  });
  assert.deepEqual(
    Object.keys(riso.files).filter((path) => path.startsWith("src/")),
    ["src/main.tsx", "src/Book.tsx", "src/drawing.tsx", "src/riso.tsx", "src/demo.css"],
  );
  const main = riso.files["src/main.tsx"]!;
  assert.match(main, /import Book from "\.\/Book\.tsx";\nimport \{ riso \} from "\.\/riso\.tsx";/);
  assert.match(main, /<Book template=\{riso\} \/>/);
  assert.doesNotMatch(main, /Demo/);
});

test("a variant name must be an identifier; main.tsx and demo.css are taken", () => {
  assert.throws(() => variantRender(variants, "night-sky"), /Not a variant name/);
  assert.throws(
    () =>
      stackblitzProject({
        name: "x",
        title: "X",
        description: "",
        files: [
          { name: "Demo.tsx", text: "" },
          { name: "main.tsx", text: "" },
        ],
        css: "",
        versions,
      }),
    /can't be named main\.tsx/,
  );
});
