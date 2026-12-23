import type { Expense, SplitMode } from "./types.ts";

type Splittable = Pick<Expense, "thb" | "split" | "splitMode" | "weights">;

const positive = (n: unknown) => (typeof n === "number" && Number.isFinite(n) && n > 0 ? n : 0);
const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Each person's part of an expense, in baht. Equal unless the expense has custom weights.
 * The parts always add up to `thb`, whatever the weights are (parts, percent or amounts alike).
 */
export function expenseShares(e: Splittable): Record<string, number> {
  const weights = e.splitMode && e.weights ? e.weights : null;
  const total = weights ? e.split.reduce((sum, id) => sum + positive(weights[id]), 0) : 0;
  if (weights && total > 0) return Object.fromEntries(e.split.map((id) => [id, (e.thb * positive(weights[id])) / total]));
  return Object.fromEntries(e.split.map((id) => [id, e.thb / e.split.length]));
}

/** What the person picks while editing: an equal split, or one of the custom modes. */
export type SplitChoice = "equal" | SplitMode;

/** Starting numbers for a mode: an even split that the person then adjusts. Strings, because they are typed into fields. */
export function startingWeights(mode: SplitMode, ids: string[], amount: number): Record<string, string> {
  if (mode === "shares" || ids.length === 0) return Object.fromEntries(ids.map((id) => [id, "1"]));
  const whole = mode === "percent" ? 100 : amount;
  const each = Math.floor((whole / ids.length) * 100) / 100;
  const first = round2(whole - each * (ids.length - 1)); // the first person takes the odd satang so it adds up exactly
  return Object.fromEntries(ids.map((id, i) => [id, String(i === 0 ? first : each)]));
}

export const weightNumbers = (weights: Record<string, string>, ids: string[]): Record<string, number> =>
  Object.fromEntries(ids.map((id) => [id, parseFloat(weights[id]) || 0]));

export interface SplitStatus {
  ok: boolean;
  /** What the numbers add up to now. */
  total: number;
  /** What they should add up to (percent: 100, amount: the expense total). Not set for shares. */
  target?: number;
}

/** Whether custom numbers describe a complete split. */
export function splitStatus(mode: SplitMode, weights: Record<string, number>, ids: string[], amount: number): SplitStatus {
  const total = ids.reduce((sum, id) => sum + (weights[id] ?? 0), 0);
  if (mode === "shares") return { ok: ids.length > 0 && total > 0, total };
  const target = mode === "percent" ? 100 : amount;
  return { ok: ids.length > 0 && target > 0 && Math.abs(total - target) < 0.005, total, target };
}

/** What someone newly added to a custom split starts with: 1 part, or 0 of a percent or amount. */
const newSharerWeight = (choice: SplitMode) => (choice === "shares" ? "1" : "0");

/** Adds or removes a person from an expense's sharers, keeping a custom split's typed numbers in step. */
export function toggleSharer(split: string[], typed: Record<string, string>, choice: SplitChoice, id: string) {
  const on = split.includes(id);
  const nextSplit = on ? split.filter((x) => x !== id) : [...split, id];
  if (choice === "equal") return { split: nextSplit, typed };
  const nextTyped = on ? Object.fromEntries(Object.entries(typed).filter(([k]) => k !== id)) : { ...typed, [id]: newSharerWeight(choice) };
  return { split: nextSplit, typed: nextTyped };
}

/** Puts everyone in the split. Numbers already typed stay; anyone without one starts like a newly added sharer. */
export function selectAllSharers(everyone: string[], typed: Record<string, string>, choice: SplitChoice) {
  if (choice === "equal") return { split: everyone, typed };
  const fresh = Object.fromEntries(everyone.map((id) => [id, newSharerWeight(choice)]));
  return { split: everyone, typed: { ...fresh, ...typed } };
}

export type SplitWho = { kind: "everyone" } | { kind: "nobody" } | { kind: "names"; names: string } | { kind: "count"; count: number };

/** How to describe the sharers on one line. Up to two names fit on a phone. */
export function splitWho(sharers: string[], everyone: number): SplitWho {
  if (sharers.length === 0) return { kind: "nobody" };
  if (sharers.length === everyone && everyone > 1) return { kind: "everyone" };
  return sharers.length <= 2 ? { kind: "names", names: sharers.join(", ") } : { kind: "count", count: sharers.length };
}
