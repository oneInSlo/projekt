import js from "@eslint/js"
import globals from "globals"
import tseslint from "typescript-eslint"

const potentialBugs = {
  "no-unreachable": "error",
  "no-unreachable-loop": "error",
  "no-unsafe-finally": "error",
  "no-useless-catch": "error",
  "preserve-caught-error": "error",
  "no-promise-executor-return": "error",
  "no-self-compare": "error",
  "no-unmodified-loop-condition": "error",
  "no-constant-binary-expression": "error",
}

const maintainability = {
  complexity: ["error", 15],
  "max-depth": ["error", 4],
  "max-params": ["error", 5],
  "max-nested-callbacks": ["error", 4],
}

const testCallees = ["test", "it", "describe"]
const forbiddenTestModifiers = [
  { property: "only", message: "Fokusiran test (.only) izključi vse ostale teste." },
  { property: "skip", message: "Preskočen test (.skip) ne sme priti v main." },
  { property: "fixme", message: "Test, označen s .fixme, se ne izvede." },
  { property: "todo", message: "Nedokončan test (.todo) ne sme priti v main." },
]

const agentShortcuts = {
  "no-empty": ["error", { allowEmptyCatch: false }],
  "no-restricted-properties": [
    "error",
    ...testCallees.flatMap((object) =>
      forbiddenTestModifiers.map(({ property, message }) => ({ object, property, message })),
    ),
  ],
  "no-warning-comments": ["error", { terms: ["todo", "fixme", "xxx", "not implemented"], location: "start" }],
}

const unusedVars = { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrors: "none", ignoreRestSiblings: true }

export default [
  {
    ignores: [
      "**/node_modules/**",
      "**/dist/**",
      "**/coverage/**",
      "**/uploads/**",
      "frontend/src/components/ui/**",
      "megalinter-reports/**",
      "e2e/playwright-report/**",
      "e2e/test-results/**",
    ],
  },
  {
    linterOptions: { reportUnusedDisableDirectives: "error" },
  },
  js.configs.recommended,
  {
    files: ["**/*.{js,mjs}"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: globals.node,
    },
    rules: {
      ...potentialBugs,
      ...maintainability,
      ...agentShortcuts,
      "no-unused-vars": ["error", unusedVars],
    },
  },
  ...tseslint.configs.recommended.map((config) => ({ ...config, files: ["**/*.{ts,tsx}"] })),
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
      globals: { ...globals.browser, ...globals.node },
    },
    rules: {
      ...potentialBugs,
      ...maintainability,
      ...agentShortcuts,
      "no-unused-vars": "off",
      "@typescript-eslint/no-unused-vars": ["error", unusedVars],
    },
  },
]
