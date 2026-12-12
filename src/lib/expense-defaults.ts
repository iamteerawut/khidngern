import { tripRate } from "./rates.ts";
import { tripUsesFund } from "./trip-ops.ts";
import { FUND, type CategoryId, type Expense, type Trip } from "./types.ts";

export type StartingPoint = Pick<Expense, "currency" | "rate" | "payer" | "split">;

/** Where a new expense starts: what you did last time (else the trip's default currency), you as the payer (else the fund, once the trip uses one), and everyone sharing. */
export function newExpenseDefaults(trip: Trip, meId?: string | null): StartingPoint {
  const last = trip.expenses.reduce<Expense | undefined>((a, e) => (!a || e.ts > a.ts ? e : a), undefined);
  const everyone = trip.members.map((m) => m.id);
  const exists = (id: string) => everyone.includes(id);
  const sharers = last?.split.filter(exists) ?? [];
  const currency = last?.currency ?? trip.currency ?? "THB";
  const fundOn = tripUsesFund(trip);
  const lastPayer = last && (last.payer === FUND ? fundOn : exists(last.payer)) ? last.payer : undefined;
  return {
    currency,
    rate: tripRate(trip, currency),
    payer: lastPayer ?? meId ?? (fundOn ? FUND : (everyone[0] ?? FUND)),
    split: sharers.length ? sharers : everyone,
  };
}

/**
 * Notes used before, newest first and from `category` first, so "7-11" or "Taxi" is one tap.
 * Names equal to a category label (the automatic note) are skipped.
 */
export function recentNotes(expenses: Expense[], category: CategoryId, categoryLabels: ReadonlySet<string>, limit = 6): Expense[] {
  const seen = new Set<string>();
  return expenses
    .slice()
    .sort((a, b) => b.ts - a.ts)
    .filter((e) => {
      const key = e.name.toLowerCase();
      if (!e.name.trim() || categoryLabels.has(e.name) || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => Number(b.category === category) - Number(a.category === category))
    .slice(0, limit);
}
