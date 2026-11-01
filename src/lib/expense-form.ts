import { fromDateInput, toDateInput } from "./dates.ts";
import { weightNumbers, type SplitChoice } from "./split.ts";
import type { CategoryId, Expense, PayerId, PayMethod } from "./types.ts";

/** What the expense form holds when "Save" is pressed. */
export interface ExpenseFields {
  amount: number;
  currency: string;
  rate: number;
  category: CategoryId;
  name: string;
  payer: PayerId;
  /** Members sharing it, in the order of the member list. */
  sharers: string[];
  choice: SplitChoice;
  /** What was typed per person (parts, percent or amount); only the sharers' entries count. */
  weights: Record<string, string>;
  /** yyyy-mm-dd */
  date: string;
  method?: PayMethod;
  place: string;
  paidAt?: number;
}

/**
 * The expense to store. `editing` is the one being changed: it keeps its id, and its time of day if the date is unchanged.
 */
export function buildExpense(f: ExpenseFields, editing: Expense | null, newId: () => string): Expense {
  return {
    id: editing?.id ?? newId(),
    name: f.name.trim(),
    category: f.category,
    amount: f.amount,
    currency: f.currency,
    rate: f.rate,
    thb: f.amount * f.rate,
    payer: f.payer,
    split: f.sharers,
    method: f.method,
    place: f.place.trim() || undefined,
    paidAt: f.paidAt,
    ...(f.choice !== "equal" && { splitMode: f.choice, weights: weightNumbers(f.weights, f.sharers) }),
    ts: editing && f.date === toDateInput(editing.ts) ? editing.ts : fromDateInput(f.date),
  };
}
