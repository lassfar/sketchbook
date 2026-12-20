import type { Preview } from "@storybook/react-vite";
import { createElement } from "react";
import "../packages/core/src/style.css";

/**
 * The two pages the book is checked on, painted by the stories themselves (the test runner
 * doesn't paint Storybook's backgrounds), with their text colour: the focus ring follows it.
 */
const pages = {
  dark: { background: "#19191C", color: "#f4efe6" },
  light: { background: "#F4F1EA", color: "#19191c" },
} as const;

/** The package's styles only: what a project that installs it gets. */
const preview: Preview = {
  parameters: {
    // Every story's accessibility check (axe) fails its test.
    a11y: { test: "error" },
    layout: "fullscreen",
    backgrounds: {
      options: {
        dark: { name: "Dark", value: pages.dark.background },
        light: { name: "Light", value: pages.light.background },
      },
    },
  },
  // The book is tuned for a dark page first; the Light story checks it on a light one.
  initialGlobals: { backgrounds: { value: "dark" } },
  decorators: [
    (Story, { globals }) =>
      createElement(
        "div",
        {
          className: globals.backgrounds?.value === "light" ? undefined : "sb-on-dark",
          style: {
            ...pages[globals.backgrounds?.value === "light" ? "light" : "dark"],
            boxSizing: "border-box",
            minHeight: "100vh",
            padding: 24,
          },
        },
        // A dark page darkens the shadow under the book (the warm default is for light pages).
        createElement("style", null, ".sb-on-dark .sb { --sb-ground: rgb(0 0 0 / 0.5); }"),
        createElement(Story),
      ),
  ],
};

export default preview;
