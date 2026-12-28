// Drags and speeds come from components/app, so everything feels the same.
// Run: npx eslint -c motion.eslint.mjs .
import tsParser from "@typescript-eslint/parser"
import { defineConfig, globalIgnores } from "eslint/config"

const message =
  "Do not write a drag by hand. Use a piece from .claude/rules/gestures.md, or useDrag."
const speed =
  "Do not write a speed by hand. Use SPEED from components/app/feel.ts, or duration-quick, -base, -slow or -travel."
const moves = "/^(pointermove|touchmove|mousemove)$/"

export default defineConfig([
  globalIgnores([
    "**/dist/**",
    "**/.next/**",
    "**/build/**",
    "**/components/ui/**",
    "**/components/app/drag.ts",
    "**/components/app/feel.ts",
    "**/components/app/soft-scroll.ts",
  ]),
  {
    files: ["**/*.{js,jsx,ts,tsx}"],
    languageOptions: {
      parser: tsParser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    linterOptions: { reportUnusedDisableDirectives: "off" },
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "JSXAttribute[name.name=/^on(Pointer|Touch|Mouse)Move(Capture)?$/]",
          message,
        },
        {
          selector: `CallExpression[callee.name='addEventListener'][arguments.0.value=${moves}]`,
          message,
        },
        {
          selector: `CallExpression[callee.property.name='addEventListener'][arguments.0.value=${moves}]`,
          message,
        },
        // Only where something is animated: data has durations too
        ...[
          "CallExpression[callee.property.name='animate']",
          "JSXAttribute[name.name='transition']",
          "Property[key.name='transition']",
        ].map((where) => ({
          selector: `${where} Property[key.name=/^(duration|stiffness|damping|bounce)$/] > Literal[value>0]`,
          message: speed,
        })),
        {
          selector:
            "Literal[value=/(^|\\s|:)duration-(\\d|\\[)|\\btransition-all\\b/]",
          message: speed,
        },
      ],
    },
  },
])
