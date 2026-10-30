import type { CategoryId, Expense } from "./types.ts";

export interface HistoryFilter {
  query: string;
  category?: CategoryId;
  /** Expenses this person paid for or shares in. */
  memberId?: string;
}

/**
 * Narrow the history. `describe` gives the text a search should look through (the note, place,
 * category, who paid ... in the language on screen), so the search matches what people read.
 */
export function filterExpenses(expenses: Expense[], f: HistoryFilter, describe: (e: Expense) => string): Expense[] {
  const words = f.query.toLowerCase().split(/\s+/).filter(Boolean);
  return expenses.filter((e) => {
    if (f.category && e.category !== f.category) return false;
    if (f.memberId && e.payer !== f.memberId && !e.split.includes(f.memberId)) return false;
    if (words.length === 0) return true;
    const text = describe(e).toLowerCase();
    return words.every((w) => text.includes(w));
  });
}
