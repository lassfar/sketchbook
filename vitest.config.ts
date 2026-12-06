import path from "node:path";

import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

const dirname = import.meta.dirname;

/**
 * Two projects:
 * - `unit` (`npm test`): the core's and the component's unit tests, the docs and boundary
 *   tests, and the release scripts' (`scripts/*.test.mjs`), in Node. No browser.
 * - `stories` (`npm run test:stories`): every story as a test in Chromium (its play function and
 *   an axe check), through Storybook's Vitest addon. Needs `npx playwright install chromium`.
 */
export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "unit",
          environment: "node",
          include: ["src/**/*.test.{ts,tsx}", "scripts/**/*.test.mjs"],
        },
      },
      {
        plugins: [storybookTest({ configDir: path.join(dirname, ".storybook") })],
        test: {
          name: "stories",
          browser: {
            enabled: true,
            headless: true,
            provider: playwright({}),
            instances: [{ browser: "chromium" }],
          },
        },
      },
    ],
  },
});
