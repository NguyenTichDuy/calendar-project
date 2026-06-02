// @ts-check
import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import prettier from "eslint-config-prettier";

export default tseslint.config(
  // Ignore build artifacts and deps across the whole workspace.
  {
    ignores: [
      "**/dist/**",
      "**/build/**",
      "**/node_modules/**",
      "**/coverage/**",
    ],
  },

  // Base JS + TS recommended rules everywhere.
  js.configs.recommended,
  ...tseslint.configs.recommended,

  // Frontend: React (apps/web).
  {
    files: ["apps/web/**/*.{ts,tsx}"],
    languageOptions: {
      globals: globals.browser,
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": [
        "warn",
        { allowConstantExport: true },
      ],
    },
  },

  // Backend: Node/NestJS (apps/api).
  {
    files: ["apps/api/**/*.ts"],
    languageOptions: {
      globals: globals.node,
      parserOptions: {
        sourceType: "module",
      },
    },
    rules: {
      // Nest relies heavily on decorators and DI; relax a couple of strict TS rules.
      "@typescript-eslint/no-extraneous-class": "off",
      "@typescript-eslint/interface-name-prefix": "off",
    },
  },

  // Turn off rules that conflict with Prettier — keep this last.
  prettier,
);
