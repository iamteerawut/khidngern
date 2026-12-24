"use client";

import { isOwner } from "@/lib/access";
import { getCategory } from "@/lib/constants";
import { dayLabel, groupByDay } from "@/lib/dates";
import { dayNumber } from "@/lib/trip-dates";
import { baht, fmt } from "@/lib/format";
import { expenseShareCue } from "@/lib/expense-row";
import { expenseName, useI18n } from "@/lib/i18n";
import { FUND, type Expense, type Trip } from "@/lib/types";
import { rows } from "@/lib/ui";
import { CategoryIcon } from "./CategoryIcon";
import { ListRow } from "./ListRow";

export function ExpenseList({ trip, expenses, onEdit, highlightId }: { trip: Trip; expenses: Expense[]; onEdit: (e: Expense) => void; highlightId?: string | null }) {
  const { t, locale } = useI18n();
  const payerName = (e: Expense) => (e.payer === FUND ? t.fund : trip.members.find((m) => m.id === e.payer)?.name ?? "?");
  const groupTitle = (ts: number) => {
    const label = dayLabel(ts, locale, t);
    const day = trip.endDate && trip.endDate !== trip.startDate && dayNumber(ts, trip.startDate);
    return day ? label + " · " + t.dayN(day) : label;
  };
  const editable = isOwner(trip) && trip.status !== "closed";
  return (
    <>
      {groupByDay(expenses).map((g) => (
        <section key={g.key} className="mb-3.5">
          <h3 className="mx-0.5 mb-2 text-meta font-medium text-ink-soft">{groupTitle(g.ts)}</h3>
          <div className={rows}>
            {g.items.map((e) => {
              const cue = expenseShareCue(e, trip.members);
              const paidFor = cue?.kind === "for" ? t.paidFor(cue.name) : undefined;
              const splitWith = cue?.kind === "count" ? t.splitAmong(cue.people) : "";
              const splitLabel = e.paidBack ? t.paidBackShort : e.splitMode ? t.splitCustom : "";
              return (
                <ListRow
                  key={e.id}
                  lead={<CategoryIcon category={getCategory(e.category)} tile />}
                  title={expenseName(e, t)}
                  sub={[t.paidBy(payerName(e)), splitWith, splitLabel].filter(Boolean).join(" · ")}
                  pill={paidFor}
                  amount={baht(e.thb)}
                  amountSub={e.currency !== "THB" ? `${fmt(e.amount)} ${e.currency}` : undefined}
                  flash={e.id === highlightId}
                  expenseId={e.id}
                  onClick={editable ? () => onEdit(e) : undefined}
                />
              );
            })}
          </div>
        </section>
      ))}
    </>
  );
}
