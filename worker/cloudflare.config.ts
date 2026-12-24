import { bindings, defineConfig, exports, triggers } from "cf/config";
import * as entrypoint from "./index.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "khidngern",
    compatibilityDate: "2026-12-04",
    entrypoint,
    triggers: [triggers.scheduled({ schedule: "17 4 * * *" })],
    exports: {
      TripLive: exports.durableObject({ storage: "sqlite" }),
    },
    env: {
      WRITES: bindings.rateLimit({ namespace: "24701", simple: { limit: 60, period: 60 } }),
      BACKUPS: bindings.rateLimit({ namespace: "24702", simple: { limit: 15, period: 60 } }),
      DB: bindings.d1({ name: "khidngern", id: "87e3267c-efb4-422e-9c96-e234ef74d747" }),
    },
    observability: {
      enabled: true,
      logs: { enabled: true, headSamplingRate: 1 },
      traces: { enabled: true, headSamplingRate: 0.01 },
    },
  },
});
