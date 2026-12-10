// The website: Astro + Starlight, static. React only for the book, as islands. The package comes
// from npm (site/package.json pins the release), imported by its public names only.
import react from "@astrojs/react";
import starlight from "@astrojs/starlight";
import { defineConfig } from "astro/config";

const site = "https://sketchbook.lassfar.com";
const OG_ALT =
  "Sketchbook: paper pages that fold from the corner you pull. An open book with its corner folding.";

export default defineConfig({
  site,
  integrations: [
    starlight({
      title: "Sketchbook",
      description:
        "A sketchbook for the web: paper pages that fold from the corner you pull. A React component and a framework-free core, with no dependencies.",
      favicon: "/favicon.svg",
      // The logo: the mark and the name, drawn as paths (no font). Dark letters on the light
      // theme, light letters on the dark one. The title stays in the link for screen readers.
      logo: {
        light: "./src/assets/logo-light.svg",
        dark: "./src/assets/logo-dark.svg",
        replacesTitle: true,
      },
      // The site has its own dark theme. Dark Reader's recolouring made the book's ink unreadable on
      // its paper, so the extension leaves the site alone.
      // The image shown when a page is shared (Slack, X, LinkedIn…), drawn in src/assets/og.svg.
      // Starlight writes the other social tags from each page's title and description.
      head: [
        { tag: "meta", attrs: { name: "darkreader-lock" } },
        { tag: "meta", attrs: { property: "og:image", content: `${site}/og.jpg` } },
        { tag: "meta", attrs: { property: "og:image:width", content: "1200" } },
        { tag: "meta", attrs: { property: "og:image:height", content: "630" } },
        { tag: "meta", attrs: { property: "og:image:alt", content: OG_ALT } },
        { tag: "meta", attrs: { name: "twitter:image", content: `${site}/og.jpg` } },
        { tag: "meta", attrs: { name: "twitter:image:alt", content: OG_ALT } },
      ],
      social: [
        { icon: "github", label: "GitHub", href: "https://github.com/lassfar/sketchbook" },
        { icon: "npm", label: "npm", href: "https://www.npmjs.com/package/@lassfar/sketchbook" },
        {
          icon: "storybook",
          label: "Storybook: every state of the book",
          href: "https://lassfar.github.io/sketchbook",
        },
      ],
      // Guides are written by hand; the reference, How it works and the changelog are generated
      // from the installed release (scripts/generate.ts). Starlight fails the build on an entry
      // with no page.
      sidebar: [
        { label: "Start here", items: ["getting-started"] },
        { label: "Guides", items: [{ autogenerate: { directory: "guides" } }] },
        { label: "Demos", items: [{ autogenerate: { directory: "demos" } }] },
        { label: "Reference", items: [{ autogenerate: { directory: "reference" } }] },
        { label: "More", items: ["how-it-works", "changelog"] },
      ],
      components: { Hero: "./src/components/Hero.astro" },
      customCss: ["./src/styles/site.css", "./src/demos/demo.css"],
    }),
    react(),
  ],
});
