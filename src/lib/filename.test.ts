import assert from "node:assert/strict";
import { test } from "node:test";
import { tripFileName } from "./filename.ts";

test("Thai names keep their vowels and tone marks", () => {
  assert.equal(tripFileName("khidngern", "ชิงเต๋า Trip 2026", "json"), "khidngern-ชิงเต๋า-Trip-2026.json");
});

test("slashes, emoji and spaces become single dashes", () => {
  assert.equal(tripFileName("khidngern", "Beach / Bangkok 🏖️  trip!", "json"), "khidngern-Beach-Bangkok-trip.json");
});

test("an empty or symbol-only name still gives a usable file", () => {
  assert.equal(tripFileName("khidngern", "!!!", "json"), "khidngern-trip.json");
});

test("very long names are shortened", () => {
  assert.ok(tripFileName("khidngern", "a".repeat(200), "json").length < 60);
});
