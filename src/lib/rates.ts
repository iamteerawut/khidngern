import { CURRENCIES, getCurrency } from "./constants.ts";
import type { Expense, Trip } from "./types.ts";

const FRANKFURTER = "https://api.frankfurter.dev/v2/rates";

/** Built-in fallbacks used offline or when the market fetch fails. */
export function seedRates(): Record<string, number> {
  return Object.fromEntries(CURRENCIES.map((c) => [c.code, c.rate]));
}

/**
 * Trim a market rate for display/entry: usually 3 decimals (5.098, 0.230).
 * Rates under 0.01 keep 4 decimals so things like VND don't round to zero.
 */
export function roundRate(n: number): number {
  if (!(n > 0) || !Number.isFinite(n)) return n;
  if (n >= 0.01) return Math.round(n * 1000) / 1000;
  return Math.round(n * 10000) / 10000;
}

export function normalizeRates(rates: Record<string, number>): Record<string, number> {
  const out: Record<string, number> = { THB: 1 };
  for (const [code, rate] of Object.entries(rates)) {
    if (code === "THB") continue;
    if (typeof rate === "number" && Number.isFinite(rate) && rate > 0) out[code] = rate;
  }
  return out;
}

/** Currencies on this trip, THB first. Includes `current` if it is missing from the table. */
export function tripCurrencyOptions(
  trip: Pick<Trip, "rates" | "rate" | "currency">,
  current?: string,
): { code: string; rate: number }[] {
  const codes = ["THB", ...Object.keys(trip.rates ?? {}).filter((c) => c !== "THB")];
  if (current && !codes.includes(current)) codes.push(current);
  return codes.map((code) => ({ code, rate: tripRate(trip, code) }));
}

/** THB per 1 unit of `code`. Prefers the trip table, then legacy trip.rate, then the built-in seed. */
export function tripRate(trip: Pick<Trip, "rates" | "rate" | "currency">, code: string): number {
  if (code === "THB") return 1;
  const fromTable = trip.rates?.[code];
  if (fromTable && fromTable > 0) return fromTable;
  if (trip.currency === code && trip.rate && trip.rate > 0) return trip.rate;
  const seeded = getCurrency(code).rate;
  return seeded > 0 ? seeded : 1;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export function expenseInRates(e: Expense, rates: Record<string, number>): Expense {
  const rate = e.currency === "THB" ? 1 : (rates[e.currency] ?? e.rate);
  return { ...e, rate, thb: round2(e.amount * rate) };
}

/** Writes the rate table and recomputes every expense's baht value from it. */
export function withRates(trip: Trip, rates: Record<string, number>, ratesFetchedAt?: number): Trip {
  const next = normalizeRates(rates);
  return {
    ...trip,
    rates: next,
    rate: undefined,
    ...(ratesFetchedAt !== undefined ? { ratesFetchedAt } : {}),
    expenses: trip.expenses.map((e) => expenseInRates(e, next)),
  };
}

export interface RateImpact {
  changed: { code: string; from: number; to: number; count: number }[];
  expenseCount: number;
  totalBefore: number;
  totalAfter: number;
  hasPayments: boolean;
}

/** What recalculating would do if `nextRates` replaced the trip table. */
export function rateImpact(trip: Trip, nextRates: Record<string, number>): RateImpact {
  const current = normalizeRates(trip.rates ?? {});
  const next = normalizeRates(nextRates);
  const codes = new Set([...Object.keys(current), ...Object.keys(next), ...trip.expenses.map((e) => e.currency)]);
  const changed: RateImpact["changed"] = [];
  let expenseCount = 0;
  for (const code of codes) {
    if (code === "THB") continue;
    const from = tripRate({ ...trip, rates: current }, code);
    const to = next[code] ?? from;
    if (Math.abs(from - to) < 1e-9) continue;
    const count = trip.expenses.filter((e) => e.currency === code).length;
    changed.push({ code, from, to, count });
    expenseCount += count;
  }
  const totalBefore = trip.expenses.reduce((s, e) => s + e.thb, 0);
  const totalAfter = trip.expenses.map((e) => expenseInRates(e, next)).reduce((s, e) => s + e.thb, 0);
  return { changed, expenseCount, totalBefore, totalAfter, hasPayments: trip.payments.length > 0 };
}

function withoutPayMethod(e: Expense): Expense {
  if (!("method" in e)) return e;
  const next = { ...e } as Expense & { method?: unknown };
  delete next.method;
  return next;
}

/**
 * Older trips stored a single default `rate` and per-expense rates.
 * Build one table and recalculate so every currency has one rule.
 * Also drops leftover `method` from when paid-with was a field.
 */
export function migrateTripRates(trip: Trip): Trip {
  if (trip.expenses.some((e) => "method" in e)) {
    trip = { ...trip, expenses: trip.expenses.map(withoutPayMethod) };
  }
  if (trip.rates && Object.keys(trip.rates).length > 0) {
    const rates = normalizeRates(trip.rates);
    const needsRecalc = trip.expenses.some((e) => {
      const next = expenseInRates(e, rates);
      return Math.abs(e.thb - next.thb) >= 1e-9 || Math.abs(e.rate - next.rate) >= 1e-9;
    });
    if (!needsRecalc && trip.rate === undefined) {
      return trip.rates.THB === 1 ? trip : { ...trip, rates };
    }
    return withRates({ ...trip, rate: undefined }, rates, trip.ratesFetchedAt);
  }

  const rates = seedRates();
  // Newest expense wins per currency, then the trip default overrides that currency.
  for (const e of [...trip.expenses].sort((a, b) => a.ts - b.ts)) {
    if (e.currency !== "THB" && e.rate > 0) rates[e.currency] = e.rate;
  }
  if (trip.currency && trip.currency !== "THB" && trip.rate && trip.rate > 0) rates[trip.currency] = trip.rate;
  return withRates({ ...trip, rate: undefined }, rates, trip.ratesFetchedAt);
}

export type RatesSource = "market" | "fallback";

/**
 * Market rates as THB per 1 foreign unit (Frankfurter). Returns null on network/API failure.
 * `codes` may include THB; it is always stored as 1.
 */
export async function fetchMarketRates(codes: string[], fetchImpl: typeof fetch = fetch): Promise<{ rates: Record<string, number>; fetchedAt: number; source: RatesSource } | null> {
  const want = [...new Set(codes.map((c) => c.toUpperCase()).filter((c) => c !== "THB"))];
  if (want.length === 0) return { rates: { THB: 1 }, fetchedAt: Date.now(), source: "market" };

  try {
    const url = `${FRANKFURTER}?base=thb&quotes=${want.map((c) => c.toLowerCase()).join(",")}`;
    const res = await fetchImpl(url);
    if (!res.ok) return null;
    const rows = (await res.json()) as { base: string; quote: string; rate: number }[];
    if (!Array.isArray(rows) || rows.length === 0) return null;
    const rates: Record<string, number> = { THB: 1 };
    for (const row of rows) {
      const quote = String(row.quote || "").toUpperCase();
      const raw = Number(row.rate);
      if (!quote || !(raw > 0)) continue;
      // API returns quote-per-THB; the app stores THB-per-quote, trimmed to a few decimals.
      rates[quote] = roundRate(1 / raw);
    }
    for (const code of want) {
      if (!(rates[code] > 0)) rates[code] = roundRate(getCurrency(code).rate);
    }
    return { rates: normalizeRates(rates), fetchedAt: Date.now(), source: "market" };
  } catch {
    return null;
  }
}

/** Fetch market rates, or the built-in seeds when offline / the API fails (only for the codes asked). */
export async function loadTripRates(codes: string[] = CURRENCIES.map((c) => c.code), fetchImpl: typeof fetch = fetch) {
  const market = await fetchMarketRates(codes, fetchImpl);
  if (market) return market;
  const seeds = seedRates();
  const rates = normalizeRates(Object.fromEntries(codes.map((code) => [code, seeds[code] ?? getCurrency(code).rate])));
  return { rates, fetchedAt: Date.now(), source: "fallback" as const };
}
