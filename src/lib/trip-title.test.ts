import assert from "node:assert/strict";
import { test } from "node:test";
import { tripDocumentTitle } from "./trip-title.ts";

test("a loaded trip names the browser tab after the trip", () => {
  assert.equal(tripDocumentTitle("Harbor weekend"), "Harbor weekend · Khidngern");
});

test("a blank trip name keeps the app title", () => {
  assert.equal(tripDocumentTitle("  "), "Khidngern · คิดเงิน");
});
