"use client";

import { useI18n } from "@/lib/i18n";
import type { Expense, Trip } from "@/lib/types";
import { sectionHead, textLink } from "@/lib/ui";
import { ExpenseList } from "./ExpenseList";

const SHOWN = 5;

interface Props {
  trip: Trip;
  /** Id of the row to flash (just saved). */
  fresh: string | null;
  onEdit: (e: Expense) => void;
  onSeeAll: () => void;
  canEdit: boolean;
}

/** The latest expenses, or the right nudge when there are none: add people first, then log the first expense. */
export function RecentExpenses({ trip, fresh, onEdit, onSeeAll, canEdit }: Props) {
  const { t } = useI18n();
  const recent = trip.expenses.slice().sort((a, b) => b.ts - a.ts).slice(0, SHOWN);

  if (!recent.length) {
    const needsPeople = canEdit && trip.members.length === 0;
    return (
      <div className="flex flex-col gap-0.5 rounded-xl border border-dashed border-line bg-white px-3 py-4 text-center">
        <b className="text-sm font-semibold">{needsPeople ? t.noPeopleTitle : t.noExpenses}</b>
        {canEdit && <span className="text-xs text-ink-soft">{needsPeople ? t.noPeopleHint : t.noExpensesHint}</span>}
      </div>
    );
  }

  return (
    <>
      <div className={sectionHead}>
        <h2>{t.recent}</h2>
        {trip.expenses.length > SHOWN && (
          <button type="button" className={textLink} onClick={onSeeAll}>
            {t.seeAll} ({trip.expenses.length})
          </button>
        )}
      </div>
      <ExpenseList trip={trip} expenses={recent} onEdit={onEdit} highlightId={fresh} />
    </>
  );
}
