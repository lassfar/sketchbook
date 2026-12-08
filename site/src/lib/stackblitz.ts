/**
 * A demo as a StackBlitz project: the demo's own file, run by a small Vite app, with the package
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

/** The project for one demo: `src/Demo.tsx` is the demo's file as it is, unchanged. */
export function stackblitzProject(demo: {
  name: string;
  title: string;
  description: string;
  source: string;
  css: string;
  versions: Versions;
}): DemoProject {
  const { versions: v } = demo;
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
import Demo from "./Demo.tsx";
import "./demo.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <main className="demo">
      <Demo />
    </main>
  </StrictMode>,
);
`,
      "src/Demo.tsx": demo.source,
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
