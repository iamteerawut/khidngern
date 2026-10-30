import { toDateInput } from "./dates.ts";
import type { Dict } from "./i18n/en.ts";
import { hasOwnNote } from "./i18n/expense-name.ts";
import { expenseShares } from "./split.ts";
import type { Trip } from "./types.ts";

/** Quote a value for CSV. Text that starts like a formula gets a leading apostrophe so spreadsheets don't run it. */
function cell(value: string | number | undefined): string {
  if (value === undefined) return "";
  let s = String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const money = (n: number) => (Math.round(n * 100) / 100).toFixed(2);

/**
 * Every expense as a spreadsheet: one row each, oldest first, with a column per person holding their part in baht.
 * Starts with a byte-order mark so Excel reads Thai correctly.
 */
export function expensesCsv(trip: Trip, t: Dict): string {
  const c = t.csv;
  const people = trip.members.map((m) => m.name);
  const nameOf = (id?: string) => trip.members.find((m) => m.id === id)?.name;
  const splitType = { shares: t.splitShares, percent: t.splitPercent, amount: t.splitAmount };
  const method = { cash: t.methodCash, card: t.methodCard, transfer: t.methodTransfer };

  const header = [c.date, c.note, c.category, c.amount, c.currency, c.rate, c.thb, c.paidBy, c.splitBetween, c.splitType, c.method, c.place, ...people];
  const rows = trip.expenses
    .slice()
    .sort((a, b) => a.ts - b.ts)
    .map((e) => {
      const shares = expenseShares(e);
      return [
        toDateInput(e.ts),
        hasOwnNote(e) ? e.name : "", // the person's own note, not the automatic category label
        t.categories[e.category],
        money(e.amount),
        e.currency,
        e.rate,
        money(e.thb),
        e.payer === "fund" ? t.fund : (nameOf(e.payer) ?? ""),
        e.split.map((id) => nameOf(id) ?? "").join(" + "),
        e.splitMode ? splitType[e.splitMode] : t.splitEqual,
        e.method ? method[e.method] : undefined,
        e.place,
        ...trip.members.map((m) => (m.id in shares ? money(shares[m.id]) : "")),
      ];
    });
  return "﻿" + [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}
