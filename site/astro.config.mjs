// The website: Astro + Starlight, static. React only for the book, as islands. The package comes
// from npm (site/package.json pins the release), imported by its public names only.
import react from "@astrojs/react";
import starlight from "@astrojs/starlight";
import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://sketchbook.lassfar.com",
  integrations: [
    starlight({
      title: "Sketchbook",
      description:
        "A sketchbook for the web: paper pages that fold from the corner you pull. A React component and a framework-free core, with no dependencies.",
      favicon: "/favicon.svg",
      social: [
        { icon: "github", label: "GitHub", href: "https://github.com/lassfar/sketchbook" },
        { icon: "npm", label: "npm", href: "https://www.npmjs.com/package/@lassfar/sketchbook" },
        {
          icon: "storybook",
          label: "Storybook: every state of the book",
          href: "https://lassfar.github.io/sketchbook",
        },
      ],
      // A group appears as its pages land: Starlight fails the build on an entry with no page.
      sidebar: [{ label: "Start here", items: ["getting-started"] }],
      components: { Hero: "./src/components/Hero.astro" },
      customCss: ["./src/styles/site.css"],
    }),
    react(),
  ],
});
