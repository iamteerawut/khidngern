import assert from "node:assert/strict";
import { test } from "node:test";
import { calcTrip, settle, type Transfer } from "../../../src/lib/calc.ts";
import { expenseShares } from "../../../src/lib/split.ts";
import type { Expense, FundEntry, Member, Payment, Trip } from "../../../src/lib/types.ts";

/**
 * Coverage: src/lib/calc.ts calcTrip and settle, src/lib/split.ts expenseShares.
 * Sync commit: 1af2a978b3f21190ce0e9e76776ff04d28ad31ff
 * Those three functions matched that commit when this check last passed.
 * Move the sync commit only after confirming the check still describes them.
 *
 * Bound: 3 members; nets on a 0.5 baht grid from -20 to 20 that sum to 0;
 * trips with 0–2 expenses of 30 or 100 baht, equal or 2:1 shares, an optional
 * 60 baht fund top-up, an optional fund-paid expense, and an optional 10 baht
 * recorded payment. A paid-back expense is covered by its own test: it stays
 * in the total and out of paid, share, and the fund. Not every real trip.
 * Rates other than THB, more than 3 members, and more than 2 expenses are
 * outside this check.
 */

const members: Member[] = [
  { id: "a", name: "A", color: "#000000" },
  { id: "b", name: "B", color: "#000000" },
  { id: "c", name: "C", color: "#000000" },
];

const round2 = (n: number) => Math.round(n * 100) / 100;

const trip = (expenses: Expense[], fund: FundEntry[] = [], payments: Payment[] = []): Trip => ({
  id: "t",
  name: "T",
  status: "active",
  createdAt: 1,
  members,
  fund,
  expenses,
  payments,
});

const expense = (n: number, payer: string, thb: number, split: string[], shares: boolean): Expense => ({
  id: `e${n}`,
  ts: n,
  name: "",
  category: "food",
  amount: thb,
  currency: "THB",
  rate: 1,
  thb,
  payer,
  split,
  ...(shares ? { splitMode: "shares" as const, weights: Object.fromEntries(split.map((id, i) => [id, i === 0 ? 2 : 1])) } : {}),
});

/** Why these transfers fail to clear `net`, or null when they do. */
export function settlementGap(net: Record<string, number>, transfers: Transfer[]): string | null {
  const left: Record<string, number> = {};
  let owed = 0;
  for (const m of members) {
    const v = round2(net[m.id] ?? 0);
    left[m.id] = net[m.id] ?? 0;
    if (v > 0.005) owed += v;
  }
  let moved = 0;
  for (const t of transfers) {
    if (!(t.amount > 0.005)) return `transfer of ${t.amount} is not a real payment`;
    if (t.from === t.to) return `${t.from} pays themself`;
    if (!(t.from in left) || !(t.to in left)) return `${t.from} → ${t.to} names someone who is not on the trip`;
    left[t.from] += t.amount;
    left[t.to] -= t.amount;
    moved += t.amount;
  }
  for (const m of members) {
    if (Math.abs(left[m.id]) > 0.02) return `${m.id} still ${left[m.id].toFixed(4)} after settlement`;
  }
  if (Math.abs(moved - owed) > 0.05) return `transfers move ${moved.toFixed(2)} but ${owed.toFixed(2)} is owed`;
  return null;
}

/** Same steps as settle, with the payment loop removed. Used only to show the check can fail. */
function settleWithoutTransfers(group: Member[], net: Record<string, number>): Transfer[] {
  const owe: { id: string; v: number }[] = [];
  const get: { id: string; v: number }[] = [];
  for (const m of group) {
    const v = Math.round(net[m.id] * 100) / 100;
    if (v > 0.005) get.push({ id: m.id, v });
    else if (v < -0.005) owe.push({ id: m.id, v: -v });
  }
  owe.sort((a, b) => b.v - a.v);
  get.sort((a, b) => b.v - a.v);
  return [];
}

function balancedNets(): Record<string, number>[] {
  const out: Record<string, number>[] = [];
  for (let a = -40; a <= 40; a++) {
    for (let b = -40; b <= 40; b++) {
      const c = -(a + b);
      if (c < -40 || c > 40) continue;
      out.push({ a: a / 2, b: b / 2, c: c / 2 });
    }
  }
  return out;
}

function generatedTrips(): Trip[] {
  const splits = [["a", "b", "c"], ["a", "b"], ["b", "c"], ["a"]];
  const payers = ["a", "b", "c"];
  const amounts = [30, 100];
  const one: Expense[][] = [[]];
  for (const payer of payers) {
    for (const thb of amounts) {
      for (const split of splits) {
        if (!split.includes(payer) && payer !== "fund") {
          // A payer who is outside the split is a real case (they paid for others).
        }
        for (const shares of [false, true]) {
          if (shares && split.length < 2) continue;
          one.push([expense(1, payer, thb, split, shares)]);
        }
      }
    }
  }
  const two: Expense[][] = [];
  for (const first of one) {
    if (first.length === 0) continue;
    for (const payer of payers) {
      for (const split of [["a", "b", "c"], ["a", "b"]]) {
        two.push([...first, expense(2, payer, 30, split, false)]);
      }
    }
  }
  const shapes = [...one, ...two];
  const trips: Trip[] = [];
  const fund: FundEntry[] = [{ id: "f", memberId: "a", amount: 60, ts: 1 }];
  const payment: Payment[] = [{ id: "p", from: "b", to: "a", amount: 10, ts: 2 }];
  for (const expenses of shapes) {
    trips.push(trip(expenses));
    trips.push(trip(expenses, [], payment));
    const withFund = expenses.map((e, i) => (i === 0 ? { ...e, payer: "fund" } : e));
    trips.push(trip(withFund, fund));
  }
  return trips;
}

test("settle clears every 3-person net in the 0.5 baht grid", () => {
  const nets = balancedNets();
  assert.ok(nets.length > 1000);
  for (const net of nets) {
    const gap = settlementGap(net, settle(members, net));
    assert.equal(gap, null, `${gap} for net ${JSON.stringify(net)}`);
  }
});

test("a settle that records no transfers fails the same grid", () => {
  const net = { a: 100, b: -50, c: -50 };
  const gap = settlementGap(net, settleWithoutTransfers(members, net));
  assert.ok(gap, "the broken settle was expected to leave a balance");
});

test("a paid-back expense stays in the total and out of who owes whom", () => {
  const ticket = { ...expense(1, "a", 900, ["a", "b", "c"], false), category: "travel" as const, paidBack: true as const };
  const dinner = expense(2, "a", 300, ["a", "b", "c"], false);
  const t = trip([ticket, dinner]);
  const totals = calcTrip(t);
  assert.equal(totals.total, 1200);
  assert.equal(totals.byCategory.travel, 900);
  assert.equal(totals.paid.a, 300);
  assert.deepEqual([totals.share.a, totals.share.b, totals.share.c], [100, 100, 100]);
  assert.equal(settlementGap(totals.net, settle(t.members, totals.net)), null);
  assert.deepEqual(settle(t.members, totals.net).map((x) => [x.from, x.to, x.amount]), [["b", "a", 100], ["c", "a", 100]]);
});

test("calcTrip balances sum to zero and settle clears them, inside the trip bound", () => {
  const trips = generatedTrips();
  assert.ok(trips.length > 100);
  for (const t of trips) {
    for (const e of t.expenses) {
      const parts = Object.values(expenseShares(e));
      const sum = parts.reduce((x, y) => x + y, 0);
      assert.ok(Math.abs(sum - e.thb) < 0.02, `shares of ${e.thb} summed to ${sum}`);
    }
    const totals = calcTrip(t);
    const netSum = Object.values(totals.net).reduce((x, y) => x + y, 0);
    assert.ok(Math.abs(netSum) < 0.02, `nets summed to ${netSum} for ${JSON.stringify(t.expenses)} fund ${t.fund.length} payments ${t.payments.length}`);
    const gap = settlementGap(totals.net, settle(t.members, totals.net));
    assert.equal(gap, null, `${gap} after ${JSON.stringify(t.expenses.map((e) => ({ payer: e.payer, thb: e.thb, split: e.split })))}`);
  }
});
