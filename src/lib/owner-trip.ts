import { FUND, type Expense, type FundEntry, type Member, type Payment, type SplitMode, type Trip } from "./types.ts";

export type ShareState = "private" | "published" | "revoked";

export interface OwnerTripRow {
  id: string;
  ownerSecretHash: string;
  name: string;
  status: Trip["status"];
  createdAt: number;
  startDate?: string;
  endDate?: string;
  currency?: string;
  ratesFetchedAt?: number;
  revision: number;
  shareState: ShareState;
  updatedAt: number;
}

export interface RateRow {
  currency: string;
  rate: number;
}

export interface MemberRow {
  id: string;
  name: string;
  color: string;
  promptPayId?: string;
  sharePromptPay: boolean;
  sortOrder: number;
}

export interface FundRow {
  id: string;
  memberId: string;
  amount: number;
  ts: number;
}

export interface ExpenseRow {
  id: string;
  name: string;
  category: Expense["category"];
  amount: number;
  currency: string;
  rate: number;
  thb: number;
  payer: string;
  ts: number;
  splitMode?: SplitMode;
  place?: string;
  paidBack: boolean;
}

export interface SplitRow {
  expenseId: string;
  memberId: string;
  sortOrder: number;
  weight?: number;
}

export interface PaymentRow {
  id: string;
  from: string;
  to: string;
  amount: number;
  ts: number;
}

export interface OwnerTripParts {
  trip: OwnerTripRow;
  rates: RateRow[];
  members: MemberRow[];
  fund: FundRow[];
  expenses: ExpenseRow[];
  splits: SplitRow[];
  payments: PaymentRow[];
}

/** Drop the owner secret before a trip is stored or returned. The hash stays so a guest can claim it. */
export function ownerTripPayload(trip: Trip): Trip {
  const next = { ...trip };
  delete next.ownerSecret;
  return next;
}

export function tripRefsOk(trip: Trip): boolean {
  const ids = new Set(trip.members.map((m) => m.id));
  for (const entry of trip.fund) if (!ids.has(entry.memberId)) return false;
  for (const expense of trip.expenses) {
    if (expense.payer !== FUND && !ids.has(expense.payer)) return false;
    if (expense.split.some((id) => !ids.has(id))) return false;
    if (expense.weights && Object.keys(expense.weights).some((id) => !ids.has(id))) return false;
  }
  for (const payment of trip.payments) {
    if (!ids.has(payment.from) || !ids.has(payment.to)) return false;
  }
  return true;
}

/** Closed trips keep currency, rates, people, fund, and expenses. Payments and status may still change. */
export function closedTripLocked(current: Trip, incoming: Trip): boolean {
  if (current.status !== "closed" || incoming.status !== "closed") return false;
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  return !(
    current.currency === incoming.currency &&
    same(current.rates ?? {}, incoming.rates ?? {}) &&
    same(current.members, incoming.members) &&
    same(current.fund, incoming.fund) &&
    same(current.expenses, incoming.expenses)
  );
}

export function partsFromTrip(trip: Trip, ownerSecretHash: string, revision: number, shareState: ShareState, updatedAt: number): OwnerTripParts {
  const stored = ownerTripPayload(trip);
  const rates = Object.entries(stored.rates ?? { THB: 1 }).map(([currency, rate]) => ({ currency, rate }));
  if (!rates.some((row) => row.currency === "THB")) rates.unshift({ currency: "THB", rate: 1 });
  return {
    trip: {
      id: stored.id,
      ownerSecretHash,
      name: stored.name,
      status: stored.status,
      createdAt: stored.createdAt,
      startDate: stored.startDate,
      endDate: stored.endDate,
      currency: stored.currency,
      ratesFetchedAt: stored.ratesFetchedAt,
      revision,
      shareState,
      updatedAt,
    },
    rates,
    members: stored.members.map((member, sortOrder) => ({
      id: member.id,
      name: member.name,
      color: member.color,
      promptPayId: member.promptPayId,
      sharePromptPay: member.sharePromptPay === true,
      sortOrder,
    })),
    fund: stored.fund.map((entry) => ({ id: entry.id, memberId: entry.memberId, amount: entry.amount, ts: entry.ts })),
    expenses: stored.expenses.map((expense) => ({
      id: expense.id,
      name: expense.name,
      category: expense.category,
      amount: expense.amount,
      currency: expense.currency,
      rate: expense.rate,
      thb: expense.thb,
      payer: expense.payer,
      ts: expense.ts,
      splitMode: expense.splitMode,
      place: expense.place,
      paidBack: expense.paidBack === true,
    })),
    splits: stored.expenses.flatMap((expense) =>
      expense.split.map((memberId, sortOrder) => ({
        expenseId: expense.id,
        memberId,
        sortOrder,
        weight: expense.splitMode && expense.weights ? expense.weights[memberId] : undefined,
      })),
    ),
    payments: stored.payments.map((payment) => ({
      id: payment.id,
      from: payment.from,
      to: payment.to,
      amount: payment.amount,
      ts: payment.ts,
    })),
  };
}

export function tripFromParts(parts: OwnerTripParts): Trip {
  const rates = Object.fromEntries(parts.rates.map((row) => [row.currency, row.rate]));
  if (rates.THB !== 1) rates.THB = 1;
  const members: Member[] = [...parts.members]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((row) => {
      const member: Member = { id: row.id, name: row.name, color: row.color };
      if (row.promptPayId) member.promptPayId = row.promptPayId;
      if (row.sharePromptPay && row.promptPayId) member.sharePromptPay = true;
      return member;
    });
  const splitsByExpense = new Map<string, SplitRow[]>();
  for (const split of parts.splits) {
    const list = splitsByExpense.get(split.expenseId) ?? [];
    list.push(split);
    splitsByExpense.set(split.expenseId, list);
  }
  const expenses: Expense[] = parts.expenses.map((row) => {
    const splits = [...(splitsByExpense.get(row.id) ?? [])].sort((a, b) => a.sortOrder - b.sortOrder);
    const expense: Expense = {
      id: row.id,
      name: row.name,
      category: row.category,
      amount: row.amount,
      currency: row.currency,
      rate: row.rate,
      thb: row.thb,
      payer: row.payer,
      split: splits.map((split) => split.memberId),
      ts: row.ts,
    };
    if (row.splitMode) expense.splitMode = row.splitMode;
    if (row.splitMode) {
      expense.weights = Object.fromEntries(splits.filter((split) => split.weight !== undefined).map((split) => [split.memberId, split.weight as number]));
    }
    if (row.place) expense.place = row.place;
    if (row.paidBack) expense.paidBack = true;
    return expense;
  });
  const fund: FundEntry[] = parts.fund.map((row) => ({ id: row.id, memberId: row.memberId, amount: row.amount, ts: row.ts }));
  const payments: Payment[] = parts.payments.map((row) => ({ id: row.id, from: row.from, to: row.to, amount: row.amount, ts: row.ts }));
  const trip: Trip = {
    id: parts.trip.id,
    name: parts.trip.name,
    status: parts.trip.status,
    members,
    fund,
    expenses,
    payments,
    createdAt: parts.trip.createdAt,
    rates,
    ownerSecretHash: parts.trip.ownerSecretHash,
  };
  if (parts.trip.startDate) trip.startDate = parts.trip.startDate;
  if (parts.trip.endDate) trip.endDate = parts.trip.endDate;
  if (parts.trip.currency) trip.currency = parts.trip.currency;
  if (parts.trip.ratesFetchedAt !== undefined) trip.ratesFetchedAt = parts.trip.ratesFetchedAt;
  return trip;
}

/** Stable owner payload used to decide whether two copies are the same trip. */
export function ownerTripSignature(trip: Trip): string {
  return JSON.stringify(ownerTripPayload(trip));
}
