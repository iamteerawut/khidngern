import { fromDateInput, toDateInput } from "./dates.ts";
import { weightNumbers, type SplitChoice } from "./split.ts";
import type { CategoryId, Expense, PayerId } from "./types.ts";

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
  /** Already settled outside the trip. Omitted from the stored expense when false. */
  paidBack: boolean;
}

/**
 * The expense to store. `editing` is the one being changed: it keeps its id, and its time of day if the date is unchanged.
 * Place used to be a separate field; put where/what in the note instead.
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
    ...(f.choice !== "equal" && { splitMode: f.choice, weights: weightNumbers(f.weights, f.sharers) }),
    ...(f.paidBack && { paidBack: true as const }),
    ts: editing && f.date === toDateInput(editing.ts) ? editing.ts : fromDateInput(f.date),
  };
}
