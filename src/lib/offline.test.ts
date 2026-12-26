import assert from "node:assert/strict";
import { test } from "node:test";
import { offlineTripPages, STARTER_TRIP_ID } from "./offline-pages.ts";

test("a loaded trip keeps its page for offline use", () => {
  assert.deepEqual(offlineTripPages("11111111-1111-4111-8111-111111111111"), [
    "/trips/11111111-1111-4111-8111-111111111111",
  ]);
});

test("the starter trip used for offline creation includes the trip page", () => {
  assert.ok(offlineTripPages(STARTER_TRIP_ID).includes(`/trips/${STARTER_TRIP_ID}`));
});
