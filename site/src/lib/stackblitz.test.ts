/** The StackBlitz project of a demo. Run: `npm test` in `site/`. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { formFields, stackblitzProject, TOOLING } from "./stackblitz.ts";

const versions = {
  sketchbook: "0.1.1",
  react: "19.3.1",
  reactDom: "19.3.1",
  typesReact: "19.3.3",
  typesReactDom: "19.3.0",
};
const source = '"use client";\n\nexport default function Demo() {\n  return <p>Hi</p>;\n}\n';
const project = stackblitzProject({
  name: "basic",
  title: "A <first> book",
  description: "A small diary.",
  source,
  css: ".demo { padding: 1rem; }\n",
  versions,
});

test("the demo's own file, unchanged", () => {
  assert.equal(project.files["src/Demo.tsx"], source);
  assert.equal(project.files["src/demo.css"], ".demo { padding: 1rem; }\n");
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
  assert.equal(
    [...fields.keys()].filter((k) => k.startsWith("project[files]")).length,
    Object.keys(project.files).length,
  );
});
