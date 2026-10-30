import assert from "node:assert/strict";
import { test } from "node:test";
import { dayNumber, formatRange, tripProgress } from "./trip-dates.ts";

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h);

test("before, during and after the trip", () => {
  assert.deepEqual(tripProgress("2026-11-12", "2026-11-18", at(2026, 11, 7)), { kind: "before", daysUntil: 5 });
  assert.deepEqual(tripProgress("2026-11-12", "2026-11-18", at(2026, 11, 12, 0)), { kind: "during", day: 1, total: 7 });
  assert.deepEqual(tripProgress("2026-11-12", "2026-11-18", at(2026, 11, 15, 23)), { kind: "during", day: 4, total: 7 });
  assert.deepEqual(tripProgress("2026-11-12", "2026-11-18", at(2026, 11, 18)), { kind: "during", day: 7, total: 7 });
  assert.deepEqual(tripProgress("2026-11-12", "2026-11-18", at(2026, 11, 19, 0)), { kind: "after" });
});

test("a trip with only a start date is one day long", () => {
  assert.deepEqual(tripProgress("2026-11-12", undefined, at(2026, 11, 12)), { kind: "during", day: 1, total: 1 });
  assert.deepEqual(tripProgress("2026-11-12", undefined, at(2026, 11, 13)), { kind: "after" });
});

test("no start date means no progress", () => {
  assert.equal(tripProgress(undefined, "2026-11-18", at(2026, 11, 15)), null);
});

test("it counts calendar days across a month boundary and a daylight-saving change", () => {
  assert.deepEqual(tripProgress("2026-10-30", "2026-11-02", at(2026, 11, 1)), { kind: "during", day: 3, total: 4 });
  assert.equal(tripProgress("2026-03-28", "2026-03-30", at(2026, 3, 30))?.kind, "during");
});

test("an expense's day number counts from the start", () => {
  assert.equal(dayNumber(at(2026, 11, 12).getTime(), "2026-11-12"), 1);
  assert.equal(dayNumber(at(2026, 11, 14, 23).getTime(), "2026-11-12"), 3);
  assert.equal(dayNumber(at(2026, 11, 11).getTime(), "2026-11-12"), undefined, "before the trip");
  assert.equal(dayNumber(at(2026, 11, 14).getTime(), undefined), undefined);
});

test("date ranges read naturally in both languages", () => {
  assert.match(formatRange("2026-11-12", "2026-11-18", "en-GB"), /^12\s?[–-]\s?18 Nov 2026$/);
  assert.match(formatRange("2026-11-28", "2026-12-03", "en-GB"), /28 Nov.*3 Dec 2026/);
  assert.match(formatRange("2026-11-12", undefined, "en-GB"), /^12 Nov 2026$/);
  assert.match(formatRange("2026-11-12", "2026-11-12", "en-GB"), /^12 Nov 2026$/);
  assert.match(formatRange("2026-11-12", "2026-11-18", "th-TH"), /2569/);
});
