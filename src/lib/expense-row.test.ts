import assert from "node:assert/strict";
import { test } from "node:test";
import { expenseShareCue } from "./expense-row.ts";

const members = [
  { id: "a", name: "Ann" },
  { id: "b", name: "Ben" },
  { id: "c", name: "Chai" },
];

test("a payment for one other person alone names them", () => {
  assert.deepEqual(expenseShareCue({ payer: "a", split: ["b"] }, members), { kind: "for", name: "Ben" });
});

test("a split of more than one person is a count, including the payer plus one friend", () => {
  assert.deepEqual(expenseShareCue({ payer: "a", split: ["a", "b"] }, members), { kind: "count", people: 2 });
  assert.deepEqual(expenseShareCue({ payer: "a", split: ["a", "b", "c"] }, members), { kind: "count", people: 3 });
  assert.deepEqual(expenseShareCue({ payer: "a", split: ["b", "c"] }, members), { kind: "count", people: 2 });
});

test("a bill for the payer alone has no share cue", () => {
  assert.equal(expenseShareCue({ payer: "a", split: ["a"] }, members), undefined);
});

test("the fund paying for one person names that person", () => {
  assert.deepEqual(expenseShareCue({ payer: "fund", split: ["b"] }, members), { kind: "for", name: "Ben" });
});
