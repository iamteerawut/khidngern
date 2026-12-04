import { COLORS } from "./constants.ts";
import { expenseInRates, normalizeRates, seedRates, tripRate, withRates } from "./rates.ts";
import { FUND, type Expense, type FundEntry, type Payment, type Trip, type TripDetails } from "./types.ts";

export { withRates } from "./rates.ts";

export const newestFirst = (trips: Trip[]) => [...trips].sort((a, b) => b.createdAt - a.createdAt);

/** A trip with nobody and nothing in it yet. Pass `access` when this device is the owner. */
export function newTrip(
  details: TripDetails,
  id: string,
  createdAt: number,
  access?: { ownerSecret: string; ownerSecretHash: string },
): Trip {
  const rates = normalizeRates(details.rates ?? seedRates());
  return {
    id,
    name: details.name,
    status: "active",
    members: [],
    fund: [],
    expenses: [],
    payments: [],
    createdAt,
    startDate: details.startDate,
    endDate: details.endDate,
    currency: details.currency,
    rates,
    ratesFetchedAt: details.ratesFetchedAt,
    ...access,
  };
}

/** Name, dates, default currency, and the shared rate table (recalculates expenses when rates change). */
export function withTripDetails(trip: Trip, details: TripDetails): Trip {
  const next: Trip = {
    ...trip,
    name: details.name,
    startDate: details.startDate,
    endDate: details.endDate,
    currency: details.currency,
  };
  if (!details.rates) return next;
  return withRates(next, details.rates, details.ratesFetchedAt);
}

/** Adds the expense, or replaces the one with the same id. Always applies the trip's rate for that currency. */
export function withExpense(trip: Trip, e: Expense): Trip {
  const rate = tripRate(trip, e.currency);
  const known = e.currency === "THB" || !!trip.rates?.[e.currency];
  const rates = known ? (trip.rates ?? { THB: 1 }) : normalizeRates({ ...(trip.rates ?? seedRates()), [e.currency]: rate });
  const expense = expenseInRates({ ...e, rate }, rates);
  const base = rates === trip.rates ? trip : { ...trip, rates };
  const exists = base.expenses.some((x) => x.id === expense.id);
  return { ...base, expenses: exists ? base.expenses.map((x) => (x.id === expense.id ? expense : x)) : [...base.expenses, expense] };
}

export const withoutExpense = (trip: Trip, id: string): Trip => ({ ...trip, expenses: trip.expenses.filter((x) => x.id !== id) });

/** Adds a person with the next colour in the palette. */
export const withMember = (trip: Trip, id: string, name: string): Trip =>
  ({ ...trip, members: [...trip.members, { id, name, color: COLORS[trip.members.length % COLORS.length] }] });

export const renamedMember = (trip: Trip, id: string, name: string): Trip =>
  ({ ...trip, members: trip.members.map((m) => (m.id === id ? { ...m, name } : m)) });

/** Sets (or, with `undefined`, clears) a person's PromptPay id. */
export const withPromptPayId = (trip: Trip, id: string, promptPayId: string | undefined): Trip =>
  ({ ...trip, members: trip.members.map((m) => (m.id === id ? { ...m, promptPayId } : m)) });

/** Whether anything in the trip refers to this person, which makes removing them unsafe. */
export const isMemberInUse = (trip: Trip, id: string) =>
  trip.expenses.some((e) => e.payer === id || e.split.includes(id)) ||
  trip.fund.some((f) => f.memberId === id) ||
  trip.payments.some((p) => p.from === id || p.to === id);

export const withoutMember = (trip: Trip, id: string): Trip => ({ ...trip, members: trip.members.filter((m) => m.id !== id) });

/** True once the group fund has a top-up or has paid a bill — the trip home shows the fund card then. */
export const tripUsesFund = (trip: Trip) =>
  trip.fund.length > 0 || trip.expenses.some((e) => e.payer === FUND);

export const withTopup = (trip: Trip, entry: FundEntry): Trip => ({ ...trip, fund: [...trip.fund, entry] });
export const withoutTopup = (trip: Trip, id: string): Trip => ({ ...trip, fund: trip.fund.filter((f) => f.id !== id) });

export const withPayment = (trip: Trip, payment: Payment): Trip => ({ ...trip, payments: [...trip.payments, payment] });
export const withoutPayment = (trip: Trip, id: string): Trip => ({ ...trip, payments: trip.payments.filter((p) => p.id !== id) });
