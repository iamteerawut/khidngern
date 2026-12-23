import assert from "node:assert/strict";
import { test } from "node:test";
import { COLORS } from "./constants.ts";
import { canRemoveTopup, isFundUnbacked, isMemberInUse, newestFirst, newTrip, renamedMember, tripUsesFund, withExpense, withMember, withoutExpense, withoutMember, withoutPayment, withoutTopup, withPayment, withPromptPayId, withTopup, withTripDetails } from "./trip-ops.ts";
import type { Expense, Trip } from "./types.ts";

const expense = (id: string, amount = 100): Expense => ({ id, ts: 1, name: "", category: "food", amount, currency: "THB", rate: 1, thb: amount, payer: "a", split: ["a"] });
const trip: Trip = newTrip({ name: "T" }, "t1", 5);

test("a new trip is empty and active, and keeps the details it was given", () => {
  const t = newTrip({ name: "Osaka", startDate: "2026-11-12", currency: "JPY", rates: { THB: 1, JPY: 0.23 } }, "t2", 9);
  assert.equal(t.name, "Osaka");
  assert.equal(t.startDate, "2026-11-12");
  assert.equal(t.currency, "JPY");
  assert.equal(t.rates!.JPY, 0.23);
  assert.equal(t.rates!.THB, 1);
  assert.deepEqual([t.id, t.status, t.createdAt, t.members, t.expenses], ["t2", "active", 9, [], []]);
});

test("saving an expense uses the trip rate for that currency", () => {
  const priced = newTrip({ name: "T", rates: { THB: 1, CNY: 5.02 } }, "t", 1);
  const saved = withExpense(priced, { id: "e", ts: 1, name: "", category: "food", amount: 100, currency: "CNY", rate: 1, thb: 1, payer: "a", split: ["a"] });
  assert.equal(saved.expenses[0].rate, 5.02);
  assert.equal(saved.expenses[0].thb, 502);
});

test("trips are listed newest first without touching the input", () => {
  const list = [newTrip({ name: "A" }, "a", 1), newTrip({ name: "C" }, "c", 3), newTrip({ name: "B" }, "b", 2)];
  assert.deepEqual(newestFirst(list).map((t) => t.id), ["c", "b", "a"]);
  assert.deepEqual(list.map((t) => t.id), ["a", "c", "b"]);
});

test("saving an expense adds a new one and replaces an edited one in place", () => {
  const one = withExpense(withExpense(trip, expense("e1")), expense("e2"));
  assert.deepEqual(one.expenses.map((e) => e.id), ["e1", "e2"]);
  const edited = withExpense(one, expense("e1", 250));
  assert.deepEqual(edited.expenses.map((e) => [e.id, e.amount]), [["e1", 250], ["e2", 100]]);
  assert.equal(trip.expenses.length, 0, "the original trip is untouched");
});

test("undoing a delete puts the expense back once, even if tapped twice", () => {
  const e = expense("e1");
  const deleted = withoutExpense(withExpense(trip, e), "e1");
  assert.equal(deleted.expenses.length, 0);
  assert.equal(withExpense(withExpense(deleted, e), e).expenses.length, 1);
});

const withTwo = withMember(withMember(trip, "a", "Bow"), "b", "Ink");

test("people are added with the next colour of the palette, which wraps around", () => {
  assert.deepEqual(withTwo.members.map((m) => m.color), [COLORS[0], COLORS[1]]);
  const many = Array.from({ length: COLORS.length + 1 }, (_, i) => i).reduce((t, i) => withMember(t, `m${i}`, `P${i}`), trip);
  assert.equal(many.members.at(-1)!.color, COLORS[0]);
});

test("renaming and setting a PromptPay id change only that person", () => {
  const renamed = renamedMember(withTwo, "a", "Bowie");
  assert.deepEqual(renamed.members.map((m) => m.name), ["Bowie", "Ink"]);
  const paid = withPromptPayId(withTwo, "b", "0812345678");
  assert.deepEqual(paid.members.map((m) => m.promptPayId), [undefined, "0812345678"]);
  assert.equal(withPromptPayId(paid, "b", undefined).members[1].promptPayId, undefined, "cleared");
});

test("a person can be removed only while nothing refers to them", () => {
  assert.equal(isMemberInUse(withTwo, "a"), false);
  assert.deepEqual(withoutMember(withTwo, "a").members.map((m) => m.id), ["b"]);
  assert.equal(isMemberInUse(withExpense(withTwo, { ...expense("e"), payer: "a", split: ["b"] }), "a"), true, "paid an expense");
  assert.equal(isMemberInUse(withExpense(withTwo, { ...expense("e"), payer: "fund", split: ["b"] }), "b"), true, "shares an expense");
  assert.equal(isMemberInUse(withTopup(withTwo, { id: "f", memberId: "a", amount: 1, ts: 1 }), "a"), true, "topped up the fund");
  assert.equal(isMemberInUse(withPayment(withTwo, { id: "p", from: "a", to: "b", amount: 1, ts: 1 }), "b"), true, "was paid back");
});

test("the group fund is unused until a top-up or a bill paid from it", () => {
  assert.equal(tripUsesFund(withTwo), false);
  assert.equal(tripUsesFund(withTopup(withTwo, { id: "f1", memberId: "a", amount: 500, ts: 1 })), true);
  assert.equal(tripUsesFund(withExpense(withTwo, { ...expense("e"), payer: "fund", split: ["a"] })), true);
  assert.equal(tripUsesFund(withExpense(withTwo, expense("e"))), false);
});

test("the last top-up stays while the fund has paid bills", () => {
  const funded = withTopup(withTwo, { id: "f1", memberId: "a", amount: 500, ts: 1 });
  const spent = withExpense(funded, { ...expense("e"), payer: "fund", split: ["a", "b"] });
  assert.equal(canRemoveTopup(funded, "f1"), true, "nothing spent yet");
  assert.equal(canRemoveTopup(spent, "f1"), false);
  assert.equal(canRemoveTopup(withTopup(spent, { id: "f2", memberId: "b", amount: 1, ts: 2 }), "f1"), true, "another remains");
  assert.equal(isFundUnbacked(spent), false);
  assert.equal(isFundUnbacked(withoutTopup(spent, "f1")), true);
  const paidBack = withExpense(funded, { ...expense("e"), payer: "fund", split: ["a"], paidBack: true });
  assert.equal(canRemoveTopup(paidBack, "f1"), true, "a paid-back bill spends nothing");
});

test("undoing a removed top-up puts it back once, even if tapped twice", () => {
  const entry = { id: "f1", memberId: "a", amount: 500, ts: 1 };
  const removed = withoutTopup(withTopup(withTwo, entry), "f1");
  assert.deepEqual(withTopup(withTopup(removed, entry), entry).fund, [entry]);
});

test("a closed trip takes a new name and dates but keeps its currency and rates", () => {
  const priced = newTrip({ name: "T", currency: "CNY", rates: { THB: 1, CNY: 5 } }, "t", 1);
  const spent = withExpense(priced, { ...expense("e"), currency: "CNY" });
  const edit = { name: "New", startDate: "2026-11-12", currency: "THB", rates: { THB: 1, CNY: 6 } };
  const closed = withTripDetails({ ...spent, status: "closed" }, edit);
  assert.deepEqual([closed.name, closed.startDate, closed.currency, closed.rates!.CNY, closed.expenses[0].thb], ["New", "2026-11-12", "CNY", 5, 500]);
  assert.equal(withTripDetails(spent, edit).expenses[0].thb, 600, "an open trip recalculates");
});

test("top-ups and payments are added and removed by id", () => {
  const funded = withTopup(withTwo, { id: "f1", memberId: "a", amount: 500, ts: 1 });
  assert.equal(funded.fund.length, 1);
  assert.equal(withoutTopup(funded, "f1").fund.length, 0);
  assert.equal(withoutTopup(funded, "missing").fund.length, 1);
  const settled = withPayment(withTwo, { id: "p1", from: "a", to: "b", amount: 50, ts: 1 });
  assert.equal(settled.payments.length, 1);
  assert.equal(withoutPayment(settled, "p1").payments.length, 0);
});
