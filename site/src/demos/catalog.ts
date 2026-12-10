import type { Variants } from "../lib/stackblitz.ts";

/**
 * Every demo: its folder under `src/demos/`, its title and a one-line description. `Demo.astro`
 * reads it for the StackBlitz project's title and description; the demo pages keep the same
 * titles.
 */
export interface DemoInfo {
  title: string;
  description: string;
  /**
   * A demo in several variants: "Open in StackBlitz" and the variant's source follow the radio
   * picked in the demo (its value is the variant's name).
   */
  variants?: Variants;
}

export const DEMOS = {
  basic: {
    title: "A first book",
    description: "A small diary with a cover and buttons to turn its pages.",
  },
  controls: {
    title: "Your own controls",
    description: "Previous and Next, a visible page line, and chapter buttons with goToPage.",
  },
  layout: {
    title: "Two pages or one",
    description: "Switch the layout live: auto, two pages side by side, or one at a time.",
  },
  dialog: {
    title: "Full screen",
    description: 'The book in a full-screen dialog, fitting its height with fit="contain".',
  },
  theming: {
    title: "Templates",
    description:
      "Eight sketchbook templates, from kraft to a night book: the boards, the paper and the ink through CSS variables, and a cover each.",
    variants: {
      entry: "Book.tsx",
      prop: "template",
      shared: ["drawing.tsx"],
      items: [
        ["kraft", "Kraft"],
        ["forest", "Forest"],
        ["watercolour", "Watercolour"],
        ["riso", "Riso"],
        ["blueprint", "Blueprint"],
        ["ledger", "Ledger"],
        ["black", "Black"],
        ["nocturne", "Nocturne"],
      ],
    },
  },
  covers: {
    title: "Covers",
    description:
      "Four front covers in plain markup and CSS, and board colours that ease between them.",
  },
  "reduced-motion": {
    title: "Reduced motion",
    description: "A site's own motion switch: the device setting, calm fades, or full motion.",
  },
  labels: {
    title: "Another language",
    description: "A French book: its name, its kind and its live line, through labels.",
  },
} as const satisfies Record<string, DemoInfo>;

export type DemoName = keyof typeof DEMOS;
