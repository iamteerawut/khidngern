import assert from "node:assert/strict";
import { test } from "node:test";
import { expenseInRates, fetchMarketRates, migrateTripRates, normalizeRates, rateImpact, roundRate, seedRates, tripCurrencyOptions, tripRate, withRates } from "./rates.ts";
import type { Expense, Trip } from "./types.ts";

const trip = (over: Partial<Trip> = {}): Trip => ({
  id: "t", name: "T", status: "active", createdAt: 1, members: [], fund: [], payments: [], expenses: [],
  ...over,
});

test("seed rates always include THB at 1 and the built-in currencies", () => {
  const r = seedRates();
  assert.equal(r.THB, 1);
  assert.ok(r.CNY > 0);
  assert.ok(r.JPY > 0);
});

test("tripCurrencyOptions lists THB first, then the trip table, and keeps a missing current code", () => {
  const listed = tripCurrencyOptions({ rates: { THB: 1, CNY: 5, JPY: 0.23 } });
  assert.deepEqual(listed.map((c) => c.code), ["THB", "CNY", "JPY"]);
  assert.equal(listed[1].rate, 5);
  const extra = tripCurrencyOptions({ rates: { THB: 1 } }, "KRW");
  assert.equal(extra.at(-1)?.code, "KRW");
  assert.ok((extra.at(-1)?.rate ?? 0) > 0);
});

test("tripRate prefers the trip table, then the legacy default, then the seed", () => {
  assert.equal(tripRate({ rates: { CNY: 5.02 } }, "CNY"), 5.02);
  assert.equal(tripRate({ currency: "CNY", rate: 4.9 }, "CNY"), 4.9);
  assert.equal(tripRate({}, "THB"), 1);
  assert.equal(tripRate({}, "CNY"), seedRates().CNY);
});

test("withRates recalculates every expense in that currency", () => {
  const before = trip({
    rates: { THB: 1, CNY: 5 },
    expenses: [
      { id: "1", ts: 1, name: "", category: "food", amount: 100, currency: "CNY", rate: 5, thb: 500, payer: "a", split: ["a"] },
      { id: "2", ts: 2, name: "", category: "food", amount: 300, currency: "THB", rate: 1, thb: 300, payer: "a", split: ["a"] },
    ],
  });
  const after = withRates(before, { CNY: 5.1 });
  assert.equal(after.rates!.CNY, 5.1);
  assert.equal(after.expenses[0].rate, 5.1);
  assert.equal(after.expenses[0].thb, 510);
  assert.equal(after.expenses[1].thb, 300);
  assert.equal(after.rate, undefined);
});

test("rateImpact summarises how totals would move", () => {
  const t = trip({
    rates: { CNY: 5 },
    payments: [{ id: "p", from: "a", to: "b", amount: 10, ts: 1 }],
    expenses: [
      { id: "1", ts: 1, name: "", category: "food", amount: 100, currency: "CNY", rate: 5, thb: 500, payer: "a", split: ["a"] },
      { id: "2", ts: 2, name: "", category: "food", amount: 50, currency: "CNY", rate: 5, thb: 250, payer: "a", split: ["a"] },
    ],
  });
  const impact = rateImpact(t, { CNY: 5.2 });
  assert.equal(impact.expenseCount, 2);
  assert.equal(impact.totalBefore, 750);
  assert.equal(impact.totalAfter, 780);
  assert.equal(impact.hasPayments, true);
  assert.deepEqual(impact.changed, [{ code: "CNY", from: 5, to: 5.2, count: 2 }]);
});

test("migrateTripRates drops a leftover payment method", () => {
  const legacy = trip({
    rates: { THB: 1 },
    expenses: [{ id: "1", ts: 1, name: "", category: "food", amount: 10, currency: "THB", rate: 1, thb: 10, payer: "a", split: ["a"] }],
  });
  (legacy.expenses[0] as Expense & { method?: string }).method = "cash";
  const migrated = migrateTripRates(legacy);
  assert.equal("method" in migrated.expenses[0], false);
});

test("migrateTripRates builds a table from legacy per-expense rates and the trip default", () => {
  const legacy = trip({
    currency: "CNY",
    rate: 5.02,
    expenses: [
      { id: "1", ts: 1, name: "", category: "food", amount: 10, currency: "CNY", rate: 5, thb: 50, payer: "a", split: ["a"] },
      { id: "2", ts: 2, name: "", category: "food", amount: 100, currency: "JPY", rate: 0.23, thb: 23, payer: "a", split: ["a"] },
    ],
  });
  const migrated = migrateTripRates(legacy);
  assert.equal(migrated.rates!.CNY, 5.02);
  assert.equal(migrated.rates!.JPY, 0.23);
  assert.equal(migrated.rate, undefined);
  assert.equal(migrated.expenses[0].thb, 50.2);
  assert.equal(migrated.expenses[1].thb, 23);
});

test("normalizeRates drops invalid entries and forces THB to 1", () => {
  assert.deepEqual(normalizeRates({ THB: 9, CNY: 5, BAD: -1, NaN: Number.NaN }), { THB: 1, CNY: 5 });
});

test("expenseInRates keeps the original amount and rewrites thb", () => {
  const e = expenseInRates(
    { id: "1", ts: 1, name: "", category: "food", amount: 40, currency: "CNY", rate: 5, thb: 200, payer: "a", split: ["a"] },
    { CNY: 5.02 },
  );
  assert.deepEqual([e.amount, e.rate, e.thb], [40, 5.02, 200.8]);
});

test("roundRate keeps five significant digits, so small rates stay accurate", () => {
  assert.equal(roundRate(34.08658), 34.087);
  assert.equal(roundRate(5.09814), 5.0981);
  assert.equal(roundRate(0.0254641), 0.025464);
  assert.equal(roundRate(0.00130731), 0.0013073);
});

test("fetchMarketRates inverts Frankfurter THB-base quotes into THB-per-unit", async () => {
  const fake = async () =>
    new Response(JSON.stringify([
      { date: "2026-12-04", base: "THB", quote: "CNY", rate: 0.19615 },
      { date: "2026-12-04", base: "THB", quote: "JPY", rate: 5 },
    ]), { status: 200 });
  const got = await fetchMarketRates(["CNY", "JPY", "THB"], fake as unknown as typeof fetch);
  assert.equal(got!.source, "market");
  assert.equal(got!.rates.CNY, 5.0981); // 1/0.19615 to 5 significant digits
  assert.equal(got!.rates.JPY, 0.2);
  assert.equal(got!.rates.THB, 1);
});

test("fetchMarketRates returns null when the network fails", async () => {
  const fake = async () => { throw new Error("offline"); };
  assert.equal(await fetchMarketRates(["CNY"], fake as unknown as typeof fetch), null);
});
