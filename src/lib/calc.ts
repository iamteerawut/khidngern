import { expenseShares } from "./split.ts";
import { FUND, type Member, type Trip } from "./types.ts";

export interface TripTotals {
  total: number;
  byCategory: Record<string, number>;
  paid: Record<string, number>;
  share: Record<string, number>;
  /** Positive = gets money back, negative = owes. Sums to zero. Recorded payments are already counted. */
  net: Record<string, number>;
  fundLeft: number;
}

export function calcTrip(t: Trip): TripTotals {
  const byCategory: Record<string, number> = {};
  const paid: Record<string, number> = {};
  const share: Record<string, number> = {};
  const topup: Record<string, number> = {};
  for (const m of t.members) paid[m.id] = share[m.id] = topup[m.id] = 0;

  let total = 0, fundIn = 0, fundOut = 0;
  for (const f of t.fund) {
    topup[f.memberId] = (topup[f.memberId] ?? 0) + f.amount;
    paid[f.memberId] = (paid[f.memberId] ?? 0) + f.amount;
    fundIn += f.amount;
  }
  for (const e of t.expenses) {
    total += e.thb;
    byCategory[e.category] = (byCategory[e.category] ?? 0) + e.thb;
    // Paid back before the trip: keep it in the total, leave it out of who owes whom.
    if (e.paidBack) continue;
    if (e.payer === FUND) fundOut += e.thb;
    else paid[e.payer] = (paid[e.payer] ?? 0) + e.thb;
    for (const [id, part] of Object.entries(expenseShares(e))) share[id] = (share[id] ?? 0) + part;
  }

  // Leftover fund cash goes back to whoever topped it up, so it isn't a claim on anyone else.
  const fundLeft = fundIn - fundOut;
  const net: Record<string, number> = {};
  for (const m of t.members) {
    const back = fundIn > 0 ? (fundLeft * topup[m.id]) / fundIn : 0;
    net[m.id] = paid[m.id] - share[m.id] - back;
  }
  // A recorded payment settles part of what the payer owes and what the receiver is owed.
  for (const p of t.payments) {
    if (p.from in net) net[p.from] += p.amount;
    if (p.to in net) net[p.to] -= p.amount;
  }
  return { total, byCategory, paid, share, net, fundLeft };
}

export interface Transfer {
  from: string;
  to: string;
  amount: number;
}

/** Greedy settlement: biggest debtor pays biggest creditor. */
export function settle(members: Member[], net: Record<string, number>): Transfer[] {
  const owe: { id: string; v: number }[] = [];
  const get: { id: string; v: number }[] = [];
  for (const m of members) {
    const v = Math.round(net[m.id] * 100) / 100;
    if (v > 0.005) get.push({ id: m.id, v });
    else if (v < -0.005) owe.push({ id: m.id, v: -v });
  }
  owe.sort((a, b) => b.v - a.v);
  get.sort((a, b) => b.v - a.v);

  const out: Transfer[] = [];
  let i = 0, j = 0;
  while (i < owe.length && j < get.length) {
    const x = Math.min(owe[i].v, get[j].v);
    if (x > 0.005) out.push({ from: owe[i].id, to: get[j].id, amount: x });
    owe[i].v -= x;
    get[j].v -= x;
    if (owe[i].v < 0.005) i++;
    if (get[j].v < 0.005) j++;
  }
  return out;
}
