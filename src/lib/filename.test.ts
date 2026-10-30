import assert from "node:assert/strict";
import { test } from "node:test";
import { slipFileName } from "./filename.ts";

test("Thai names keep their vowels and tone marks", () => {
  assert.equal(slipFileName("ชิงเต๋า Trip 2026"), "settle-up-ชิงเต๋า-Trip-2026.png");
});

test("slashes, emoji and spaces become single dashes", () => {
  assert.equal(slipFileName("Beach / Bangkok 🏖️  trip!"), "settle-up-Beach-Bangkok-trip.png");
});

test("an empty or symbol-only name still gives a usable file", () => {
  assert.equal(slipFileName("!!!"), "settle-up-trip.png");
});

test("very long names are shortened", () => {
  assert.ok(slipFileName("a".repeat(200)).length < 60);
});
