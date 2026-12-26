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
    "worker/cloudflare.config.ts",
    "worker/vite.config.ts",
    "worker/node_modules/**",
    "**/.cloudflare/**",
    ".open-next/**",
    "custom-worker.ts",
  ]),
]);

export default eslintConfig;
