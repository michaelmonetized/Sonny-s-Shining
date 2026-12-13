import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // ESLint 10 removed context.getFilename; pin the React version so eslint-plugin-react skips detection.
  { settings: { react: { version: "19.2" } } },
  // Determinism: the sim (core/data/logic) must never read wall-clock time, randomness, DOM, engine or render.
  {
    files: ["game/core/**/*.ts", "game/data/**/*.ts", "game/logic/**/*.ts"],
    rules: {
      "no-restricted-globals": [
        "error",
        "window",
        "document",
        "performance",
        "Date",
        "localStorage",
        "navigator",
        "crypto",
        "setTimeout",
        "setInterval",
        "requestAnimationFrame",
        "fetch",
        "Image",
        "AudioContext",
        "webkitAudioContext",
        "globalThis",
      ],
      "no-restricted-properties": ["error", { object: "Math", property: "random", message: "Use core/rng (seeded)." }],
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            { group: ["**/engine/**", "**/engine/*", "../engine/*"], message: "Sim must not import engine/." },
            { group: ["**/render/**", "**/render/*", "../render/*"], message: "Sim must not import render/." },
          ],
        },
      ],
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
