import assert from "node:assert/strict";
import { test } from "node:test";
import { expensesCsv } from "./export.ts";
import { en } from "./i18n/en.ts";
import { th } from "./i18n/th.ts";
import type { Expense, Trip } from "./types.ts";

const exp = (id: string, over: Partial<Expense> = {}): Expense => ({
  id, ts: new Date(2026, 10, 14, 12).getTime(), name: "", category: "food", amount: 300, currency: "THB", rate: 1, thb: 300, payer: "a", split: ["a", "b", "c"], ...over,
});
const trip = (expenses: Expense[]): Trip => ({
  id: "t", name: "T", status: "active", createdAt: 1, fund: [], payments: [], expenses,
  members: [{ id: "a", name: "Bow", color: "#000000" }, { id: "b", name: "Ink", color: "#000000" }, { id: "c", name: "Mart", color: "#000000" }],
});
const parse = (csv: string) => csv.replace(/^﻿/, "").trimEnd().split("\r\n");

test("starts with a byte-order mark so Excel reads Thai", () => {
  assert.equal(expensesCsv(trip([]), en).charCodeAt(0), 0xfeff);
});

test("one header row, then one row per expense, oldest first", () => {
  const rows = parse(expensesCsv(trip([exp("2", { ts: 2000, name: "later" }), exp("1", { ts: 1000, name: "earlier" })]), en));
  assert.equal(rows.length, 3);
  assert.match(rows[0], /^Date,Note,Category,Amount,Currency,Rate,THB,Paid by,Split between,Split type,Paid with,Place,Bow,Ink,Mart$/);
  assert.match(rows[1], /earlier/); assert.match(rows[2], /later/);
});

test("each person's column holds their part, and the parts add up to the total", () => {
  const rows = parse(expensesCsv(trip([exp("1", { thb: 1000, amount: 1000, split: ["a", "b"], splitMode: "percent", weights: { a: 70, b: 30 } })]), en));
  const cols = rows[1].split(",");
  assert.deepEqual(cols.slice(-3), ["700.00", "300.00", ""], "Mart isn't in the split");
  assert.match(rows[1], /Percent/);
});

test("equal splits, the fund as payer, method, and place", () => {
  const rows = parse(expensesCsv(trip([exp("1", { payer: "fund", method: "card", place: "Hai Di Lao" })]), en));
  assert.match(rows[1], /,Group fund,Bow \+ Ink \+ Mart,Equally,Card,Hai Di Lao,100\.00,100\.00,100\.00$/);
});

test("commas, quotes and line breaks are quoted", () => {
  const rows = expensesCsv(trip([exp("1", { name: 'Dinner, "the big one"\nlate', place: "A, B" })]), en);
  assert.ok(rows.includes('"Dinner, ""the big one""\nlate"'));
  assert.ok(rows.includes('"A, B"'));
});

test("text that looks like a formula is defused", () => {
  const rows = parse(expensesCsv(trip([exp("1", { name: "=HYPERLINK(\"http://evil\")", place: "+66 81" }), exp("2", { name: "@SUM(A1)", ts: new Date(2026, 10, 15).getTime() })]), en));
  assert.ok(!rows[1].includes(",=HYPERLINK"), rows[1]);
  assert.match(rows[1], /'=HYPERLINK/); assert.match(rows[1], /'\+66 81/); assert.match(rows[2], /'@SUM/);
});

test("the automatic category label is not exported as a note", () => {
  const rows = parse(expensesCsv(trip([exp("1", { name: "" }), exp("2", { name: "Food", ts: new Date(2026, 10, 15).getTime() })]), en));
  assert.match(rows[1], /^2026-11-14,,Food,/);
  assert.match(rows[2], /^2026-11-15,,Food,/);
});

test("it speaks Thai when asked", () => {
  const rows = parse(expensesCsv(trip([exp("1", { name: "ร้านอาหาร", method: "cash" })]), th));
  assert.match(rows[0], /^วันที่,รายการ,หมวด,จำนวนเงิน/);
  assert.match(rows[1], /ร้านอาหาร,อาหาร,300\.00,THB,1,300\.00,Bow,Bow \+ Ink \+ Mart,เท่ากัน,เงินสด/);
});

test("foreign currency keeps the original amount, the rate and the baht value", () => {
  const rows = parse(expensesCsv(trip([exp("1", { amount: 457, currency: "CNY", rate: 5.17, thb: 2362.69 })]), en));
  assert.match(rows[1], /,457\.00,CNY,5\.17,2362\.69,/);
});
