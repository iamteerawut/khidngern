import assert from "node:assert/strict";
import { test } from "node:test";
import { offlineTripPages, STARTER_TRIP_ID } from "./offline-pages.ts";

test("a loaded trip keeps its home, summary and report pages for offline use", () => {
  assert.deepEqual(offlineTripPages("11111111-1111-4111-8111-111111111111"), [
    "/trips/11111111-1111-4111-8111-111111111111",
    "/trips/11111111-1111-4111-8111-111111111111/summary",
    "/trips/11111111-1111-4111-8111-111111111111/report",
  ]);
});

test("the starter trip used for offline creation includes the report page", () => {
  assert.ok(offlineTripPages(STARTER_TRIP_ID).includes(`/trips/${STARTER_TRIP_ID}/report`));
});
