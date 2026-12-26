import { tripFromParts, type OwnerTripParts, type ShareState } from "../src/lib/owner-trip.ts";
import type { OwnerStore, StoredOwnerTrip } from "../src/lib/owner-api.ts";
import type { Expense, SplitMode, Trip } from "../src/lib/types.ts";

type TripRow = {
  id: string;
  owner_secret_hash: string;
  name: string;
  status: Trip["status"];
  created_at: number;
  start_date: string | null;
  end_date: string | null;
  currency: string | null;
  rates_fetched_at: number | null;
  revision: number;
  share_state: ShareState;
  updated_at: number;
};

async function loadParts(db: D1Database, id: string): Promise<OwnerTripParts | null> {
  const trip = await db.prepare("SELECT * FROM owner_trips WHERE id = ?").bind(id).first<TripRow>();
  if (!trip) return null;
  const [rates, members, fund, expenses, splits, payments] = await Promise.all([
    db.prepare("SELECT currency, rate FROM trip_rates WHERE trip_id = ?").bind(id).all<{ currency: string; rate: number }>(),
    db.prepare("SELECT id, name, color, prompt_pay_id, share_prompt_pay, sort_order FROM members WHERE trip_id = ? ORDER BY sort_order").bind(id).all<{
      id: string; name: string; color: string; prompt_pay_id: string | null; share_prompt_pay: number; sort_order: number;
    }>(),
    db.prepare("SELECT id, member_id, amount, ts FROM fund_entries WHERE trip_id = ?").bind(id).all<{ id: string; member_id: string; amount: number; ts: number }>(),
    db.prepare("SELECT id, name, category, amount, currency, rate, thb, payer, ts, split_mode, place, paid_back FROM expenses WHERE trip_id = ?").bind(id).all<{
      id: string; name: string; category: Expense["category"]; amount: number; currency: string; rate: number; thb: number; payer: string; ts: number; split_mode: SplitMode | null; place: string | null; paid_back: number;
    }>(),
    db.prepare("SELECT expense_id, member_id, sort_order, weight FROM expense_splits WHERE trip_id = ?").bind(id).all<{
      expense_id: string; member_id: string; sort_order: number; weight: number | null;
    }>(),
    db.prepare("SELECT id, from_member, to_member, amount, ts FROM payments WHERE trip_id = ?").bind(id).all<{
      id: string; from_member: string; to_member: string; amount: number; ts: number;
    }>(),
  ]);
  return {
    trip: {
      id: trip.id,
      ownerSecretHash: trip.owner_secret_hash,
      name: trip.name,
      status: trip.status,
      createdAt: trip.created_at,
      startDate: trip.start_date ?? undefined,
      endDate: trip.end_date ?? undefined,
      currency: trip.currency ?? undefined,
      ratesFetchedAt: trip.rates_fetched_at ?? undefined,
      revision: trip.revision,
      shareState: trip.share_state,
      updatedAt: trip.updated_at,
    },
    rates: rates.results ?? [],
    members: (members.results ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      color: row.color,
      promptPayId: row.prompt_pay_id ?? undefined,
      sharePromptPay: row.share_prompt_pay === 1,
      sortOrder: row.sort_order,
    })),
    fund: (fund.results ?? []).map((row) => ({ id: row.id, memberId: row.member_id, amount: row.amount, ts: row.ts })),
    expenses: (expenses.results ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      category: row.category,
      amount: row.amount,
      currency: row.currency,
      rate: row.rate,
      thb: row.thb,
      payer: row.payer,
      ts: row.ts,
      splitMode: row.split_mode ?? undefined,
      place: row.place ?? undefined,
      paidBack: row.paid_back === 1,
    })),
    splits: (splits.results ?? []).map((row) => ({
      expenseId: row.expense_id,
      memberId: row.member_id,
      sortOrder: row.sort_order,
      weight: row.weight ?? undefined,
    })),
    payments: (payments.results ?? []).map((row) => ({ id: row.id, from: row.from_member, to: row.to_member, amount: row.amount, ts: row.ts })),
  };
}

function childDeletes(db: D1Database, id: string) {
  return [
    db.prepare("DELETE FROM expense_splits WHERE trip_id = ?").bind(id),
    db.prepare("DELETE FROM expenses WHERE trip_id = ?").bind(id),
    db.prepare("DELETE FROM fund_entries WHERE trip_id = ?").bind(id),
    db.prepare("DELETE FROM payments WHERE trip_id = ?").bind(id),
    db.prepare("DELETE FROM members WHERE trip_id = ?").bind(id),
    db.prepare("DELETE FROM trip_rates WHERE trip_id = ?").bind(id),
  ];
}

function childInserts(db: D1Database, parts: OwnerTripParts) {
  const id = parts.trip.id;
  return [
    ...parts.rates.map((row) => db.prepare("INSERT INTO trip_rates (trip_id, currency, rate) VALUES (?, ?, ?)").bind(id, row.currency, row.rate)),
    ...parts.members.map((row) =>
      db.prepare("INSERT INTO members (trip_id, id, name, color, prompt_pay_id, share_prompt_pay, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(
        id, row.id, row.name, row.color, row.promptPayId ?? null, row.sharePromptPay ? 1 : 0, row.sortOrder,
      ),
    ),
    ...parts.fund.map((row) => db.prepare("INSERT INTO fund_entries (trip_id, id, member_id, amount, ts) VALUES (?, ?, ?, ?, ?)").bind(id, row.id, row.memberId, row.amount, row.ts)),
    ...parts.expenses.map((row) =>
      db.prepare(
        "INSERT INTO expenses (trip_id, id, name, category, amount, currency, rate, thb, payer, ts, split_mode, place, paid_back) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      ).bind(id, row.id, row.name, row.category, row.amount, row.currency, row.rate, row.thb, row.payer, row.ts, row.splitMode ?? null, row.place ?? null, row.paidBack ? 1 : 0),
    ),
    ...parts.splits.map((row) =>
      db.prepare("INSERT INTO expense_splits (trip_id, expense_id, member_id, sort_order, weight) VALUES (?, ?, ?, ?, ?)").bind(
        id, row.expenseId, row.memberId, row.sortOrder, row.weight ?? null,
      ),
    ),
    ...parts.payments.map((row) =>
      db.prepare("INSERT INTO payments (trip_id, id, from_member, to_member, amount, ts) VALUES (?, ?, ?, ?, ?, ?)").bind(
        id, row.id, row.from, row.to, row.amount, row.ts,
      ),
    ),
  ];
}

export function d1OwnerStore(db: D1Database): OwnerStore {
  return {
    async get(id) {
      const parts = await loadParts(db, id);
      if (!parts) return null;
      const stored: StoredOwnerTrip = { parts, trip: tripFromParts(parts) };
      return stored;
    },
    async commit(parts, expectedRevision) {
      const id = parts.trip.id;
      const current = await db.prepare("SELECT owner_secret_hash, revision, share_state FROM owner_trips WHERE id = ?").bind(id).first<{
        owner_secret_hash: string; revision: number; share_state: ShareState;
      }>();
      if ((current?.revision ?? 0) !== expectedRevision) return false;
      if (current && (current.owner_secret_hash !== parts.trip.ownerSecretHash || current.share_state === "revoked")) return false;
      const header = current
        ? db.prepare(
            `UPDATE owner_trips SET name = ?, status = ?, start_date = ?, end_date = ?, currency = ?, rates_fetched_at = ?, revision = ?, share_state = ?, updated_at = ?
             WHERE id = ? AND owner_secret_hash = ? AND revision = ?`,
          ).bind(
            parts.trip.name, parts.trip.status, parts.trip.startDate ?? null, parts.trip.endDate ?? null, parts.trip.currency ?? null,
            parts.trip.ratesFetchedAt ?? null, parts.trip.revision, parts.trip.shareState, parts.trip.updatedAt,
            id, parts.trip.ownerSecretHash, expectedRevision,
          )
        : db.prepare(
            `INSERT INTO owner_trips (id, owner_secret_hash, name, status, created_at, start_date, end_date, currency, rates_fetched_at, revision, share_state, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          ).bind(
            id, parts.trip.ownerSecretHash, parts.trip.name, parts.trip.status, parts.trip.createdAt, parts.trip.startDate ?? null,
            parts.trip.endDate ?? null, parts.trip.currency ?? null, parts.trip.ratesFetchedAt ?? null, parts.trip.revision,
            parts.trip.shareState, parts.trip.updatedAt,
          );
      const statements = current ? [header, ...childDeletes(db, id), ...childInserts(db, parts)] : [header, ...childInserts(db, parts)];
      const results = await db.batch(statements);
      return results[0]?.meta.changes === 1;
    },
    async remove(id, ownerSecretHash, expectedRevision) {
      const current = await db.prepare("SELECT owner_secret_hash, revision FROM owner_trips WHERE id = ?").bind(id).first<{ owner_secret_hash: string; revision: number }>();
      if (!current || current.owner_secret_hash !== ownerSecretHash || current.revision !== expectedRevision) return false;
      const results = await db.batch([
        ...childDeletes(db, id),
        db.prepare("DELETE FROM owner_trips WHERE id = ? AND owner_secret_hash = ? AND revision = ?").bind(id, ownerSecretHash, expectedRevision),
      ]);
      return results.at(-1)?.meta.changes === 1;
    },
    async setShareState(id, ownerSecretHash, shareState) {
      const result = await db.prepare("UPDATE owner_trips SET share_state = ? WHERE id = ? AND owner_secret_hash = ?").bind(shareState, id, ownerSecretHash).run();
      return result.meta.changes === 1;
    },
  };
}
