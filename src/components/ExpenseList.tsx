"use client";

import { getCategory } from "@/lib/constants";
import { dayLabel, groupByDay } from "@/lib/dates";
import { dayNumber } from "@/lib/trip-dates";
import { baht, fmt } from "@/lib/format";
import { expenseName, useI18n } from "@/lib/i18n";
import { FUND, type Expense, type Trip } from "@/lib/types";
import { rows } from "@/lib/ui";
import { CategoryIcon } from "./CategoryIcon";
import { ListRow } from "./ListRow";

export function ExpenseList({ trip, expenses, onEdit, highlightId }: { trip: Trip; expenses: Expense[]; onEdit: (e: Expense) => void; highlightId?: string | null }) {
  const { t, locale } = useI18n();
  const payerName = (e: Expense) => (e.payer === FUND ? t.fund : trip.members.find((m) => m.id === e.payer)?.name ?? "?");
  return (
    <>
      {groupByDay(expenses).map((g) => (
        <section key={g.key} className="mb-3.5">
          <h3 className="mx-0.5 mb-2 text-meta font-medium text-ink-soft">{dayLabel(g.ts, locale, t)}{dayNumber(g.ts, trip.startDate) && ` · ${t.dayN(dayNumber(g.ts, trip.startDate)!)}`}</h3>
          <div className={rows}>
            {g.items.map((e) => {
              const splitLabel = e.split.length < 2 ? "" : e.splitMode ? t.splitCustom : t.splitAmong(e.split.length);
              return (
                <ListRow
                  key={e.id}
                  lead={<CategoryIcon category={getCategory(e.category)} tile />}
                  title={expenseName(e, t)}
                  sub={[t.paidBy(payerName(e)), splitLabel].filter(Boolean).join(" · ")}
                  amount={baht(e.thb)}
                  amountSub={e.currency !== "THB" ? `${fmt(e.amount)} ${e.currency}` : undefined}
                  flash={e.id === highlightId}
                  expenseId={e.id}
                  onClick={() => onEdit(e)}
                />
              );
            })}
          </div>
        </section>
      ))}
    </>
  );
}
