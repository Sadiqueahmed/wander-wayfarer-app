import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

export default tseslint.config(
  // android/: the native project and its Gradle build output (copies of the web build).
  { ignores: ["dist", ".e2e-dist", "android", "playwright-report", "test-results"] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2020,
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
      "@typescript-eslint/no-unused-vars": "off",
      // 435 existing `any`s: a warning for now so CI can gate on real errors.
      // Remove them as files are touched (review step 10: TypeScript strict).
      "@typescript-eslint/no-explicit-any": "warn",
    },
  },
  {
    // Playwright fixtures call `use(...)`, which isn't a React hook.
    files: ["e2e/**/*.ts"],
    languageOptions: { globals: globals.node },
    rules: { "react-hooks/rules-of-hooks": "off" },
  },
  {
    // App code: log/debug/info are stripped from production builds, so use
    // console.warn or console.error for anything that must reach production.
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "no-console": ["warn", { allow: ["warn", "error"] }],
    },
  }
);
