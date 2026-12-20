import type { StorybookConfig } from "@storybook/react-vite";

/**
 * The packages' own Storybook: nothing but its own CSS, so the styles have to work alone.
 * Its stories are tests too (addon-vitest): the `stories` Vitest project runs them.
 */
const config: StorybookConfig = {
  stories: [
    "../packages/react/src/**/*.mdx",
    "../packages/*/src/**/*.stories.@(ts|tsx)",
    "../packages/*/stories/*.stories.tsx",
  ],
  addons: ["@storybook/addon-docs", "@storybook/addon-a11y", "@storybook/addon-vitest"],
  framework: { name: "@storybook/react-vite", options: {} },
  // Vite looks for a PostCSS config in every parent folder and could find another project's
  // (Tailwind, say). The package's CSS is plain: no PostCSS at all.
  viteFinal: (vite) => ({ ...vite, css: { ...vite.css, postcss: { plugins: [] } } }),
};

export default config;
