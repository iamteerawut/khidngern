import assert from "node:assert/strict";
import { test } from "node:test";
import { buildExpense, type ExpenseFields } from "./expense-form.ts";
import { fromDateInput, toDateInput } from "./dates.ts";

const fields: ExpenseFields = {
  amount: 100, currency: "CNY", rate: 5, category: "food", name: "  Hotpot · Qingdao ", payer: "a", sharers: ["a", "b"],
  choice: "equal", weights: {}, date: "2026-11-12", paidBack: false,
};
let n = 0;
const newId = () => `new-${++n}`;

test("a new expense gets an id, the baht value and trimmed text", () => {
  const e = buildExpense(fields, null, newId);
  assert.equal(e.id, "new-1");
  assert.equal(e.thb, 500);
  assert.equal(e.name, "Hotpot · Qingdao");
  assert.equal(e.ts, fromDateInput("2026-11-12", e.ts));
  assert.equal("splitMode" in e, false, "an equal split stores no mode");
  assert.equal("place" in e, false, "place is no longer stored from the form");
  assert.equal("method" in e, false, "payment method is no longer stored");
  assert.equal("paidBack" in e, false, "an ordinary expense is still part of the split");
});

test("already paid back is stored only when the switch is on, and editing can turn it off", () => {
  const on = buildExpense({ ...fields, paidBack: true }, null, newId);
  assert.equal(on.paidBack, true);
  const off = buildExpense(fields, on, newId);
  assert.equal("paidBack" in off, false);
});

test("editing clears a legacy place field", () => {
  const before = { ...buildExpense(fields, null, newId), place: "Old place" };
  assert.equal(buildExpense(fields, before, newId).place, undefined);
});

test("a custom split stores its mode and the numbers of the people sharing only", () => {
  const e = buildExpense({ ...fields, choice: "percent", weights: { a: "70", b: "30", gone: "99" } }, null, newId);
  assert.equal(e.splitMode, "percent");
  assert.deepEqual(e.weights, { a: 70, b: 30 });
});

test("editing keeps the id, and keeps the time of day if the day is unchanged", () => {
  const before = buildExpense(fields, null, newId);
  const same = buildExpense({ ...fields, amount: 120 }, before, newId);
  assert.deepEqual([same.id, same.ts, same.thb], [before.id, before.ts, 600]);
  const moved = buildExpense({ ...fields, date: "2026-11-13" }, before, newId);
  assert.equal(toDateInput(moved.ts), "2026-11-13");
});
