/**
 * A demo as a StackBlitz project: the demo's own files, run by a small Vite app, with the package
 * pinned to the version this site installs. Pure (strings in, files out), so it's tested on its
 * own (`stackblitz.test.ts`); `Demo.astro` turns the files into the fields of a form posted to
 * StackBlitz.
 */

/** The versions the generated project pins. Vite and its React plugin: the ones Astro uses here. */
export interface Versions {
  sketchbook: string;
  react: string;
  reactDom: string;
  typesReact: string;
  typesReactDom: string;
}

/** The tooling of the generated project (not dependencies of this site). */
export const TOOLING = { vite: "8.4.1", pluginReact: "6.3.1" } as const;

export interface DemoProject {
  title: string;
  description: string;
  /** Path → text. StackBlitz takes text files only. */
  files: Record<string, string>;
}

/** One file of a demo: its name in the demo's folder, and its text. */
export interface DemoFile {
  name: string;
  text: string;
}

/**
 * A demo's own files, from a glob of every demo's `.tsx` files (`"../demos/<folder>/<file>"` →
 * text): `Demo.tsx` first, then the others by name. Throws when the folder has no `Demo.tsx`.
 */
export function demoFiles(all: Record<string, string>, name: string): DemoFile[] {
  const files: DemoFile[] = [];
  for (const [path, text] of Object.entries(all)) {
    const [folder, file] = path.split("/").slice(-2);
    if (folder === name && file !== undefined) files.push({ name: file, text });
  }
  if (!files.some((f) => f.name === "Demo.tsx")) throw new Error(`No demo file for "${name}"`);
  const rank = (f: DemoFile) => (f.name === "Demo.tsx" ? "" : f.name);
  return files.sort((a, b) => rank(a).localeCompare(rank(b)));
}

/** What `src/main.tsx` imports and renders. */
export interface Render {
  /** Import lines, one per line. */
  imports: string;
  /** The element rendered inside `<main className="demo">`. */
  element: string;
}

/** The default: the demo's own `Demo.tsx`. */
const DEMO: Render = { imports: 'import Demo from "./Demo.tsx";', element: "<Demo />" };

/**
 * A demo in several variants (the Templates demo: one per template). Each variant is a file named
 * after it that exports it under its name; `entry`'s default export renders it as `prop`.
 */
export interface Variants {
  /** The file that renders one variant, e.g. `Book.tsx`. */
  entry: string;
  /** The entry's prop that takes the variant, e.g. `template`. */
  prop: string;
  /** Files every variant needs besides the entry and its own file. */
  shared: readonly string[];
  /** Each variant's name (its file, its export) and label, the first one shown by default. */
  items: readonly (readonly [name: string, label: string])[];
}

/** What `src/main.tsx` renders for one variant: `<Book template={kraft} />`. */
export function variantRender(variants: Variants, name: string): Render {
  // The name is written into code (`import { kraft }`), so it must be a plain identifier.
  if (!/^[A-Za-z_$][\w$]*$/.test(name)) throw new Error(`Not a variant name: "${name}"`);
  const component = variants.entry.replace(/\.tsx$/, "");
  return {
    imports: `import ${component} from "./${variants.entry}";\nimport { ${name} } from "./${name}.tsx";`,
    element: `<${component} ${variants.prop}={${name}} />`,
  };
}

/**
 * The project for one demo: each of its files goes to `src/` as it is, unchanged. `src/main.tsx`
 * renders `render`, by default `<Demo />` from `src/Demo.tsx`.
 */
export function stackblitzProject(demo: {
  name: string;
  title: string;
  description: string;
  files: DemoFile[];
  css: string;
  versions: Versions;
  render?: Render;
}): DemoProject {
  const { versions: v, render = DEMO } = demo;
  if (!demo.render && !demo.files.some((f) => f.name === "Demo.tsx")) {
    throw new Error(`No Demo.tsx in the "${demo.name}" demo`);
  }
  // The project writes these itself: a demo file of the same name would replace them.
  const taken = demo.files.find((f) => f.name === "main.tsx" || f.name === "demo.css");
  if (taken) throw new Error(`A demo file can't be named ${taken.name}`);
  const pkg = {
    name: `sketchbook-demo-${demo.name}`,
    private: true,
    type: "module",
    scripts: { dev: "vite", build: "vite build" },
    dependencies: {
      "@lassfar/sketchbook": v.sketchbook,
      react: v.react,
      "react-dom": v.reactDom,
    },
    devDependencies: {
      "@types/react": v.typesReact,
      "@types/react-dom": v.typesReactDom,
      "@vitejs/plugin-react": TOOLING.pluginReact,
      vite: TOOLING.vite,
    },
  };
  const title = `Sketchbook: ${demo.title}`;
  return {
    title,
    description: demo.description,
    files: {
      "package.json": JSON.stringify(pkg, null, 2) + "\n",
      "index.html": `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(title)}</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
`,
      "vite.config.js": `import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({ plugins: [react()] });
`,
      "tsconfig.json":
        JSON.stringify(
          {
            compilerOptions: {
              target: "ES2022",
              module: "ESNext",
              moduleResolution: "bundler",
              jsx: "react-jsx",
              strict: true,
              noEmit: true,
              allowImportingTsExtensions: true,
            },
            include: ["src"],
          },
          null,
          2,
        ) + "\n",
      "src/main.tsx": `import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
${render.imports}
import "./demo.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <main className="demo">
      ${render.element}
    </main>
  </StrictMode>,
);
`,
      ...Object.fromEntries(demo.files.map((f) => [`src/${f.name}`, f.text])),
      "src/demo.css": demo.css,
    },
  };
}

/** Enough escaping for text inside an HTML element. */
function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** The form fields StackBlitz's POST API reads: `project[title]`, `project[files][path]`… */
export function formFields(project: DemoProject): [name: string, value: string][] {
  return [
    ["project[title]", project.title],
    ["project[description]", project.description],
    ["project[template]", "node"],
    ...Object.entries(project.files).map(([path, text]): [string, string] => [
      `project[files][${path}]`,
      text,
    ]),
  ];
}
