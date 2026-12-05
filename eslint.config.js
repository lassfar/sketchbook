import js from "@eslint/js";
import prettier from "eslint-config-prettier/flat";
import reactHooks from "eslint-plugin-react-hooks";
import storybook from "eslint-plugin-storybook";
import tseslint from "typescript-eslint";

/**
 * Unused imports, variables and parameters fail lint. Exempt: parameters named `_…`, and
 * props destructured beside a rest to strip them (`{ label: _label, ...rest }`).
 */
const UNUSED = {
  args: "after-used",
  argsIgnorePattern: "^_",
  caughtErrorsIgnorePattern: "^_",
  ignoreRestSiblings: true,
};

export default tseslint.config(
  { ignores: ["dist/", "storybook-static/", "coverage/"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  reactHooks.configs.flat.recommended,
  ...storybook.configs["flat/recommended"],
  {
    // The component writes frames to the DOM through refs and mutates its player on purpose
    // (no re-render per frame): the React Compiler's rules would flag that design.
    rules: {
      "react-hooks/purity": "off",
      "react-hooks/refs": "off",
      "react-hooks/immutability": "off",
      "react-hooks/set-state-in-effect": "off",
      "react-hooks/use-memo": "off",
      "@typescript-eslint/no-unused-vars": ["error", UNUSED],
    },
  },
  {
    // The scripts run in Node.
    files: ["scripts/**/*.mjs"],
    languageOptions: { globals: { process: "readonly", console: "readonly" } },
  },
  // Prettier owns the formatting: any rule above about layout or style is turned off.
  prettier,
);
