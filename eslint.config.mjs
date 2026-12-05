import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Hardhat workspace is linted and typechecked by its own toolchain.
    "contracts/**",
  ]),
  {
    // The product shell resets modal/wizard state when a dialog opens and syncs
    // a few refs for click-outside handling. Both are intentional UI lifecycle
    // patterns; the React Compiler lint rules flag them as cascading renders.
    files: ["src/app/(product)/**/*.{ts,tsx}"],
    rules: {
      "react-hooks/set-state-in-effect": "off",
      "react-hooks/refs": "off",
    },
  },
]);

export default eslintConfig;
