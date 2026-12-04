import assert from "node:assert/strict";
import { test } from "node:test";
import { en } from "./i18n/en.ts";
import { slipImageInput } from "./slipImage.ts";
import type { Trip } from "./types.ts";

const trip: Trip = {
  id: "t", name: "Qingdao", status: "active", createdAt: 1,
  startDate: "2026-11-12", endDate: "2026-11-18",
  members: [{ id: "a", name: "Bow", color: "#000000" }, { id: "b", name: "Ink", color: "#000000" }, { id: "c", name: "Mart", color: "#000000" }],
  fund: [], payments: [],
  expenses: [
    { id: "e", ts: 1, name: "", category: "food", amount: 300, currency: "THB", rate: 1, thb: 300, payer: "a", split: ["a", "b", "c"] },
    { id: "e2", ts: 2, name: "", category: "travel", amount: 200, currency: "THB", rate: 1, thb: 200, payer: "a", split: ["a", "b"] },
  ],
};

test("the shared picture is a trip recap: dates, who went, spend by category, total", () => {
  const input = slipImageInput(trip, "en", en);
  assert.equal(input.tripName, "Qingdao");
  assert.match(input.dateLabel, /^12\s?[–-]\s?18 Nov 2026$/);
  assert.equal(input.wentWithLabel, "Went with");
  assert.equal(input.wentWith, "Bow, Ink, Mart");
  assert.deepEqual(input.categories, [
    { category: "Food", amount: "฿300.00" },
    { category: "Transport", amount: "฿200.00" },
  ]);
  assert.equal(input.total, "฿500.00");
});

test("a trip with no dates or expenses still lists the people", () => {
  const empty: Trip = { ...trip, startDate: undefined, endDate: undefined, expenses: [] };
  const input = slipImageInput(empty, "en", en);
  assert.equal(input.dateLabel, "");
  assert.equal(input.wentWith, "Bow, Ink, Mart");
  assert.deepEqual(input.categories, []);
  assert.equal(input.total, "฿0.00");
});
