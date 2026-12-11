import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // ESLint 10 removed context.getFilename; pin the React version so eslint-plugin-react skips detection.
  { settings: { react: { version: "19.2" } } },
  // Determinism: the sim (core/data/logic) must never read wall-clock time, randomness or the DOM.
  {
    files: ["game/core/**/*.ts", "game/data/**/*.ts", "game/logic/**/*.ts"],
    rules: {
      "no-restricted-globals": ["error", "window", "document", "performance", "Date", "localStorage", "navigator"],
      "no-restricted-properties": ["error", { object: "Math", property: "random", message: "Use core/rng (seeded)." }],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
