import assert from "node:assert/strict";
import { test } from "node:test";
import { findDuplicate } from "./duplicates.ts";
import type { Expense } from "./types.ts";

const DAY = 86_400_000;
const noon = new Date(2026, 10, 14, 12).getTime();
const exp = (id: string, thb: number, ts: number): Expense => ({
  id, ts, name: "", category: "food", amount: thb, currency: "THB", rate: 1, thb, payer: "fund", split: ["a"],
});

test("the same amount on the same day is flagged", () => {
  const list = [exp("e1", 450, noon), exp("e2", 80, noon)];
  assert.equal(findDuplicate(list, { thb: 450, ts: noon + 3_600_000 })?.id, "e1");
});

test("a different amount or a different day is not", () => {
  const list = [exp("e1", 450, noon)];
  assert.equal(findDuplicate(list, { thb: 451, ts: noon }), undefined);
  assert.equal(findDuplicate(list, { thb: 450, ts: noon + DAY }), undefined);
  assert.equal(findDuplicate(list, { thb: 450, ts: noon - DAY }), undefined);
});

test("converted amounts that differ only by rounding still match", () => {
  const list = [exp("e1", 457 * 5.17, noon)];
  assert.equal(findDuplicate(list, { thb: 2362.69, ts: noon })?.id, "e1");
});

test("with several matches the most recent is reported", () => {
  const list = [exp("old", 450, noon - 5000), exp("new", 450, noon)];
  assert.equal(findDuplicate(list, { thb: 450, ts: noon })?.id, "new");
});

test("an empty list has no duplicates", () => {
  assert.equal(findDuplicate([], { thb: 450, ts: noon }), undefined);
});
