import assert from "node:assert/strict";
import { test } from "node:test";
import { COLORS, tripColor } from "./constants.ts";

test("a trip keeps the same colour, and different trips spread over the palette", () => {
  const id = "0b990972-a418-4f3b-bef3-6545d310d40e";
  assert.equal(tripColor(id), tripColor(id));
  const used = new Set(Array.from({ length: 200 }, (_, i) => tripColor(crypto.randomUUID() + i)));
  assert.ok(COLORS.every((c) => used.has(c)), "every colour gets used");
});
