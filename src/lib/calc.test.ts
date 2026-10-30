import assert from "node:assert/strict";
import { test } from "node:test";
import { calcTrip, settle } from "./calc.ts";
import type { Trip } from "./types.ts";

const trip: Trip = {
  id: "t", name: "T", status: "active", createdAt: 1,
  members: [{ id: "a", name: "Bow", color: "#000000" }, { id: "b", name: "Ink", color: "#000000" }, { id: "c", name: "Mart", color: "#000000" }],
  fund: [], payments: [],
  expenses: [{ id: "e", ts: 1, name: "", category: "food", amount: 300, currency: "THB", rate: 1, thb: 300, payer: "a", split: ["a", "b", "c"] }],
};

test("without payments Ink and Mart each owe Bow 100", () => {
  const c = calcTrip(trip);
  assert.deepEqual(settle(trip.members, c.net).map((t) => [t.from, t.to, t.amount]), [["b", "a", 100], ["c", "a", 100]]);
});

test("a recorded payment removes that transfer and keeps balances summing to zero", () => {
  const paid = { ...trip, payments: [{ id: "p", from: "b", to: "a", amount: 100, ts: 2 }] };
  const c = calcTrip(paid);
  assert.deepEqual(settle(paid.members, c.net).map((t) => [t.from, t.to, t.amount]), [["c", "a", 100]]);
  assert.ok(Math.abs(Object.values(c.net).reduce((x, y) => x + y, 0)) < 1e-9);
  assert.equal(c.net.b, 0);
});

test("a partial payment leaves the remainder", () => {
  const paid = { ...trip, payments: [{ id: "p", from: "b", to: "a", amount: 40, ts: 2 }] };
  const t = settle(paid.members, calcTrip(paid).net).find((x) => x.from === "b")!;
  assert.equal(Math.round(t.amount * 100) / 100, 60);
});

test("everything paid means nothing left to settle", () => {
  const paid = { ...trip, payments: [{ id: "p", from: "b", to: "a", amount: 100, ts: 2 }, { id: "q", from: "c", to: "a", amount: 100, ts: 3 }] };
  assert.deepEqual(settle(paid.members, calcTrip(paid).net), []);
});

test("an unequal split changes who owes what", () => {
  // Bow pays 300; Ink had twice as much as Mart; Bow had nothing of it.
  const t = {
    ...trip,
    expenses: [{ ...trip.expenses[0], split: ["b", "c"], splitMode: "shares" as const, weights: { b: 2, c: 1 } }],
  };
  const c = calcTrip(t);
  assert.deepEqual(settle(t.members, c.net).map((x) => [x.from, x.to, x.amount]), [["b", "a", 200], ["c", "a", 100]]);
  assert.ok(Math.abs(Object.values(c.net).reduce((x, y) => x + y, 0)) < 1e-9, "balances still sum to zero");
  assert.equal(c.share.a, 0);
});

test("percent and amount splits sum correctly into the totals", () => {
  const t = { ...trip, expenses: [{ ...trip.expenses[0], thb: 1000, amount: 1000, splitMode: "percent" as const, weights: { a: 50, b: 30, c: 20 } }] };
  const c = calcTrip(t);
  assert.deepEqual([c.share.a, c.share.b, c.share.c].map(Math.round), [500, 300, 200]);
});

test("each expense keeps its own currency and rate, so the trip's default currency never changes the totals", () => {
  const mixed: Trip = {
    ...trip,
    expenses: [
      { id: "1", ts: 1, name: "", category: "food", amount: 300, currency: "THB", rate: 1, thb: 300, payer: "a", split: ["a", "b", "c"] },
      { id: "2", ts: 2, name: "", category: "food", amount: 100, currency: "CNY", rate: 5, thb: 500, payer: "b", split: ["a", "b", "c"] },
    ],
  };
  const before = calcTrip(mixed);
  const after = calcTrip({ ...mixed, currency: "JPY", rate: 0.24 });
  assert.equal(before.total, 800);
  assert.deepEqual(after, before);
});
