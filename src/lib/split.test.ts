import assert from "node:assert/strict";
import { test } from "node:test";
import { expenseShares, selectAllSharers, splitStatus, splitWho, startingWeights, toggleSharer, weightNumbers } from "./split.ts";

const sum = (r: Record<string, number>) => Object.values(r).reduce((a, b) => a + b, 0);
const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, `${a} vs ${b}`);

test("an equal split gives everyone the same part", () => {
  const s = expenseShares({ thb: 300, split: ["a", "b", "c"] });
  assert.deepEqual(s, { a: 100, b: 100, c: 100 });
});

test("shares split in proportion to the parts", () => {
  const s = expenseShares({ thb: 300, split: ["a", "b"], splitMode: "shares", weights: { a: 1, b: 2 } });
  close(s.a, 100); close(s.b, 200);
});

test("percent and amount weights work the same way", () => {
  const p = expenseShares({ thb: 1000, split: ["a", "b"], splitMode: "percent", weights: { a: 70, b: 30 } });
  close(p.a, 700); close(p.b, 300);
  // 10 CNY of 40 and 30 CNY of 40 => 25% and 75% of the baht total
  const a = expenseShares({ thb: 200, split: ["a", "b"], splitMode: "amount", weights: { a: 10, b: 30 } });
  close(a.a, 50); close(a.b, 150);
});

test("parts always add up to the total, even with awkward numbers", () => {
  const s = expenseShares({ thb: 2362.69, split: ["a", "b", "c"], splitMode: "percent", weights: { a: 33.33, b: 33.33, c: 33.34 } });
  close(sum(s), 2362.69);
  const t = expenseShares({ thb: 100, split: ["a", "b", "c"], splitMode: "shares", weights: { a: 1, b: 1, c: 1 } });
  close(sum(t), 100);
});

test("someone with a zero part owes nothing but stays in the list", () => {
  const s = expenseShares({ thb: 90, split: ["a", "b", "c"], splitMode: "shares", weights: { a: 1, b: 0, c: 2 } });
  close(s.a, 30); close(s.b, 0); close(s.c, 60);
});

test("missing, zero or broken weights fall back to an equal split", () => {
  assert.deepEqual(expenseShares({ thb: 60, split: ["a", "b"], splitMode: "shares" }), { a: 30, b: 30 });
  assert.deepEqual(expenseShares({ thb: 60, split: ["a", "b"], splitMode: "shares", weights: { a: 0, b: 0 } }), { a: 30, b: 30 });
  assert.deepEqual(expenseShares({ thb: 60, split: ["a", "b"], splitMode: "shares", weights: { a: -5, b: NaN } }), { a: 30, b: 30 });
});

test("weights of people not in the split are ignored", () => {
  const s = expenseShares({ thb: 100, split: ["a", "b"], splitMode: "shares", weights: { a: 1, b: 1, gone: 50 } });
  close(s.a, 50); close(s.b, 50);
});

test("starting numbers are an even split that adds up exactly", () => {
  assert.deepEqual(startingWeights("shares", ["a", "b", "c"], 0), { a: "1", b: "1", c: "1" });
  assert.deepEqual(startingWeights("percent", ["a", "b", "c"], 0), { a: "33.34", b: "33.33", c: "33.33" });
  assert.deepEqual(startingWeights("amount", ["a", "b"], 100), { a: "50", b: "50" });
  assert.deepEqual(startingWeights("amount", ["a", "b", "c"], 100), { a: "33.34", b: "33.33", c: "33.33" });
  close(sum(weightNumbers(startingWeights("amount", ["a", "b", "c"], 457.01), ["a", "b", "c"])), 457.01);
});

test("typed text becomes numbers, and junk becomes zero", () => {
  assert.deepEqual(weightNumbers({ a: "12.5", b: "", c: "abc" }, ["a", "b", "c"]), { a: 12.5, b: 0, c: 0 });
});

test("a split is complete when the numbers add up", () => {
  assert.equal(splitStatus("percent", { a: 60, b: 40 }, ["a", "b"], 100).ok, true);
  const short = splitStatus("percent", { a: 60, b: 30 }, ["a", "b"], 100);
  assert.deepEqual([short.ok, short.total, short.target], [false, 90, 100]);
  assert.equal(splitStatus("amount", { a: 20, b: 30 }, ["a", "b"], 50).ok, true);
  assert.equal(splitStatus("amount", { a: 20, b: 29.99 }, ["a", "b"], 50).ok, false);
  assert.equal(splitStatus("shares", { a: 1, b: 2 }, ["a", "b"], 50).ok, true);
  assert.equal(splitStatus("shares", { a: 0, b: 0 }, ["a", "b"], 50).ok, false);
  assert.equal(splitStatus("percent", {}, [], 50).ok, false);
});

test("select all gives people without a number the same start as adding them one by one", () => {
  const all = ["a", "b", "c"];
  assert.deepEqual(selectAllSharers(all, { a: "2", b: "1" }, "shares"), { split: all, typed: { a: "2", b: "1", c: "1" } });
  assert.deepEqual(selectAllSharers(all, { a: "100" }, "percent").typed, { a: "100", b: "0", c: "0" });
  assert.deepEqual(selectAllSharers(all, {}, "equal"), { split: all, typed: {} });
});

test("toggling a sharer keeps a custom split's numbers in step", () => {
  assert.deepEqual(toggleSharer(["a"], {}, "equal", "b"), { split: ["a", "b"], typed: {} });
  assert.deepEqual(toggleSharer(["a"], { a: "1" }, "shares", "b"), { split: ["a", "b"], typed: { a: "1", b: "1" } });
  assert.deepEqual(toggleSharer(["a"], { a: "50" }, "percent", "b"), { split: ["a", "b"], typed: { a: "50", b: "0" } });
  assert.deepEqual(toggleSharer(["a", "b"], { a: "1", b: "2" }, "shares", "a"), { split: ["b"], typed: { b: "2" } });
});

test("a closed split row says who is in it without opening it", () => {
  assert.deepEqual(splitWho(["Ann", "Noi", "Ton"], 3), { kind: "everyone" });
  assert.deepEqual(splitWho([], 3), { kind: "nobody" });
  assert.deepEqual(splitWho(["Ann"], 1), { kind: "names", names: "Ann" });
  assert.deepEqual(splitWho(["Ann", "Noi"], 5), { kind: "names", names: "Ann, Noi" });
  assert.deepEqual(splitWho(["Ann", "Noi", "Ton"], 5), { kind: "count", count: 3 });
});
