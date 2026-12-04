import assert from "node:assert/strict";
import { test } from "node:test";
import { calendarFocus, fromDateInput, groupByDay, localeTag, toDateInput } from "./dates.ts";

test("a picked date round-trips, and keeps the time of day it is combined with", () => {
  const base = new Date(2026, 5, 1, 14, 30, 5).getTime();
  const ts = fromDateInput("2026-11-12", base);
  const d = new Date(ts);
  assert.deepEqual([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds()], [2026, 10, 12, 14, 30, 5]);
  assert.equal(toDateInput(ts), "2026-11-12");
});

test("dates are zero-padded", () => {
  assert.equal(toDateInput(new Date(2026, 0, 5, 23, 59).getTime()), "2026-01-05");
});

test("items are grouped by calendar day, newest day first and newest item first within a day", () => {
  const at = (day: number, hour: number) => ({ ts: new Date(2026, 10, day, hour).getTime(), id: `${day}-${hour}` });
  const groups = groupByDay([at(1, 9), at(2, 8), at(1, 20), at(2, 18)]);
  assert.deepEqual(groups.map((g) => g.items.map((i) => i.id)), [["2-18", "2-8"], ["1-20", "1-9"]]);
});

test("the calendar focuses the selected day, else a hint such as the trip start, else today", () => {
  assert.equal(calendarFocus("2026-11-18", "2026-11-12", "2026-12-04"), "2026-11-18");
  assert.equal(calendarFocus("", "2026-11-12", "2026-12-04"), "2026-11-12");
  assert.equal(calendarFocus("", undefined, "2026-12-04"), "2026-12-04");
});

test("Thai uses the Thai calendar locale and anything else the British one", () => {
  assert.equal(localeTag("th"), "th-TH");
  assert.equal(localeTag("en"), "en-GB");
});
