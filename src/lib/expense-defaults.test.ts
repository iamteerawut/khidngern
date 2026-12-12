import assert from "node:assert/strict";
import { test } from "node:test";
import { newExpenseDefaults, recentNotes } from "./expense-defaults.ts";
import type { Expense, Trip } from "./types.ts";

const exp = (id: string, over: Partial<Expense> = {}): Expense => ({
  id, ts: 1, name: "", category: "food", amount: 1, currency: "THB", rate: 1, thb: 1, payer: "fund", split: ["a", "b"], ...over,
});
const trip = (expenses: Expense[]): Trip => ({
  id: "t", name: "T", status: "active", createdAt: 1, fund: [], payments: [], expenses,
  members: [{ id: "a", name: "Bow", color: "#000000" }, { id: "b", name: "Ink", color: "#000000" }, { id: "c", name: "Mart", color: "#000000" }],
});

test("a first expense starts with you as payer and everyone sharing", () => {
  const d = newExpenseDefaults(trip([]), "c");
  assert.deepEqual([d.currency, d.payer, d.split], ["THB", "c", ["a", "b", "c"]]);
});

test("with nobody chosen as you, and no fund yet, the first person pays", () => {
  assert.equal(newExpenseDefaults(trip([])).payer, "a");
});

test("with nobody chosen as you, a fund that is in use pays", () => {
  const funded = { ...trip([]), fund: [{ id: "f", memberId: "a", amount: 100, ts: 1 }] };
  assert.equal(newExpenseDefaults(funded).payer, "fund");
});

test("later expenses repeat the last payer, split and currency", () => {
  const d = newExpenseDefaults({ ...trip([exp("old", { ts: 1, payer: "a" }), exp("new", { ts: 2, payer: "b", split: ["b", "c"], currency: "CNY", rate: 5.17 })]), rates: { CNY: 5.02 } }, "c");
  assert.deepEqual([d.payer, d.split, d.currency, d.rate], ["b", ["b", "c"], "CNY", 5.02]);
});

test("a payer or sharer who has since been removed is dropped", () => {
  const d = newExpenseDefaults(trip([exp("e", { payer: "gone", split: ["gone"] })]), "c");
  assert.deepEqual([d.payer, d.split], ["c", ["a", "b", "c"]]);
});

test("recent notes are newest first, unique, and this category first", () => {
  const list = [
    exp("1", { ts: 1, name: "Taxi", category: "travel" }),
    exp("2", { ts: 2, name: "7-11", category: "shop" }),
    exp("3", { ts: 3, name: "taxi", category: "travel" }), // same note, different case
    exp("4", { ts: 4, name: "Food", category: "food" }), // the automatic category note
    exp("5", { ts: 5, name: "  " }),
  ];
  assert.deepEqual(recentNotes(list, "shop", new Set(["Food"])).map((e) => e.name), ["7-11", "taxi"]);
});

test("recent notes are capped", () => {
  const many = Array.from({ length: 10 }, (_, i) => exp(`e${i}`, { ts: i, name: `n${i}` }));
  assert.equal(recentNotes(many, "food", new Set()).length, 6);
});

test("with no expenses yet, a new one starts in the trip's default currency", () => {
  const d = newExpenseDefaults({ ...trip([]), currency: "CNY", rates: { CNY: 5.17 } });
  assert.deepEqual([d.currency, d.rate], ["CNY", 5.17]);
});

test("what you used last beats the trip's default currency, but the rate always comes from the trip table", () => {
  const d = newExpenseDefaults({ ...trip([exp("e", { currency: "JPY", rate: 0.23 })]), currency: "CNY", rates: { CNY: 5.17, JPY: 0.24 } });
  assert.deepEqual([d.currency, d.rate], ["JPY", 0.24]);
});

test("a currency missing from the table falls back to the built-in seed, not 1", () => {
  assert.equal(newExpenseDefaults({ ...trip([]), currency: "CNY" }).rate > 1, true);
});
