import assert from "node:assert/strict";
import { test } from "node:test";
import { filterExpenses } from "./history-filter.ts";
import type { Expense } from "./types.ts";

const exp = (id: string, over: Partial<Expense> = {}): Expense => ({
  id, ts: 1, name: "", category: "food", amount: 1, currency: "THB", rate: 1, thb: 1, payer: "a", split: ["a", "b"], ...over,
});
const list = [
  exp("1", { name: "Hai Di Lao", category: "food", payer: "a", split: ["a", "b"] }),
  exp("2", { name: "Taxi", category: "travel", payer: "b", split: ["b"] }),
  exp("3", { name: "7-11", category: "shop", payer: "fund", split: ["a"] }),
];
const describe = (e: Expense) => `${e.name} ${e.category}`;
const ids = (r: Expense[]) => r.map((e) => e.id);

test("no filter returns everything", () => {
  assert.deepEqual(ids(filterExpenses(list, { query: "" }, describe)), ["1", "2", "3"]);
});

test("search is case-insensitive and needs every word", () => {
  assert.deepEqual(ids(filterExpenses(list, { query: "TAXI" }, describe)), ["2"]);
  assert.deepEqual(ids(filterExpenses(list, { query: "hai lao" }, describe)), ["1"]);
  assert.deepEqual(ids(filterExpenses(list, { query: "hai taxi" }, describe)), []);
  assert.deepEqual(ids(filterExpenses(list, { query: "  7-11  " }, describe)), ["3"]);
});

test("category narrows the list", () => {
  assert.deepEqual(ids(filterExpenses(list, { query: "", category: "travel" }, describe)), ["2"]);
});

test("a person matches what they paid or share in", () => {
  assert.deepEqual(ids(filterExpenses(list, { query: "", memberId: "b" }, describe)), ["1", "2"]);
  assert.deepEqual(ids(filterExpenses(list, { query: "", memberId: "a" }, describe)), ["1", "3"]);
});

test("filters combine", () => {
  assert.deepEqual(ids(filterExpenses(list, { query: "t", category: "food", memberId: "a" }, describe)), []);
  assert.deepEqual(ids(filterExpenses(list, { query: "lao", category: "food", memberId: "b" }, describe)), ["1"]);
});

test("Thai text is searchable", () => {
  const th = [exp("t1", { name: "ร้านอาหารเสฉวน" }), exp("t2", { name: "แท็กซี่" })];
  assert.deepEqual(ids(filterExpenses(th, { query: "เสฉวน" }, (e) => e.name)), ["t1"]);
});
