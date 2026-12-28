// Keeps pages free of hardcoded styling, so the design system can be swapped
// without editing them. Run: npx eslint -c design-system.eslint.mjs .
import { plugin as shadcn } from "@shadcn/lint"
import tsParser from "@typescript-eslint/parser"
import { defineConfig, globalIgnores } from "eslint/config"

export default defineConfig([
  globalIgnores(["**/dist/**", "**/.next/**", "**/build/**"]),
  {
    files: ["**/*.{jsx,tsx}"],
    languageOptions: {
      parser: tsParser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: { shadcn },
    rules: {
      "shadcn/no-restyle": [
        "error",
        {
          allow: ["layout"],
          contracts: [
            {
              pattern: "^Card$|(Content|Header|Footer|Group)$",
              allow: ["layout", "spacing"],
            },
            {
              // A fixed height is "layout" to the linter, but it pins the old
              // style's control size after a swap.
              pattern: "^(Button|Input|InputGroup|SelectTrigger|NativeSelect)$",
              allow: ["layout"],
              deny: ["h-*", "size-*"],
              message: {
                layout: "Use the size prop. Styles set their own control heights.",
              },
            },
          ],
        },
      ],
      "shadcn/no-raw-colors": "error",
      "shadcn/no-arbitrary-values": ["error", { allow: ["layout"] }],
      "shadcn/no-inline-styles": "error",
      "shadcn/require-static-classes": "error",
    },
  },
  {
    // shadcn's own components style themselves.
    files: ["**/components/ui/**"],
    rules: {
      "shadcn/no-restyle": "off",
      "shadcn/no-arbitrary-values": "off",
      "shadcn/no-inline-styles": "off",
      "shadcn/require-static-classes": "off",
    },
  },
])
