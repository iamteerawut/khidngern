import type { Expense } from "./types.ts";

const sameDay = (a: number, b: number) => new Date(a).toDateString() === new Date(b).toDateString();

/**
 * An expense already logged with the same amount (in baht) on the same day: probably two people
 * entering the same bill. The most recent match wins. Equal amounts can be legitimate, so this only warns.
 */
export function findDuplicate(expenses: Expense[], candidate: { thb: number; ts: number }): Expense | undefined {
  return expenses
    .filter((e) => Math.abs(e.thb - candidate.thb) < 0.005 && sameDay(e.ts, candidate.ts))
    .sort((a, b) => b.ts - a.ts)[0];
}
