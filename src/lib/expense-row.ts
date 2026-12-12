import type { PayerId } from "./types.ts";

export type ExpenseShareCue = { kind: "for"; name: string } | { kind: "count"; people: number };

/**
 * What an expense row says about who shares the bill, besides who paid.
 * A bill shared by more than one person is only a count ("split with 2 people").
 * The name note ("for Ben") is only when someone paid for one other person alone.
 * A bill for the payer alone has no cue.
 */
export function expenseShareCue(
  expense: { payer: PayerId; split: string[] },
  members: { id: string; name: string }[],
): ExpenseShareCue | undefined {
  if (expense.split.length > 1) return { kind: "count", people: expense.split.length };
  const only = members.find((m) => m.id === expense.split[0] && m.id !== expense.payer);
  if (only) return { kind: "for", name: only.name };
  return undefined;
}
