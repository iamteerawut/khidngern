import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./index.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "khidngern",
    compatibilityDate: "2026-12-04",
    entrypoint,
    env: {
      DB: bindings.d1({ name: "khidngern", id: "87e3267c-efb4-422e-9c96-e234ef74d747" }),
    },
    observability: {
      enabled: true,
      logs: { enabled: true, headSamplingRate: 1 },
      traces: { enabled: true, headSamplingRate: 0.01 },
    },
  },
});
