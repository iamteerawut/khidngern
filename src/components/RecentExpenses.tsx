"use client";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faPlus } from "@fortawesome/free-solid-svg-icons";
import { useI18n } from "@/lib/i18n";
import type { Expense, Trip } from "@/lib/types";
import { button, sectionHead } from "@/lib/ui";
import { ExpenseList } from "./ExpenseList";

const SHOWN = 5;

interface Props {
  trip: Trip;
  /** Id of the row to flash (just saved). */
  fresh: string | null;
  onEdit: (e: Expense) => void;
  onSeeAll: () => void;
  onAddPeople: () => void;
  canEdit: boolean;
}

/** The latest expenses, or the right nudge when there are none: add people first, then log the first expense. */
export function RecentExpenses({ trip, fresh, onEdit, onSeeAll, onAddPeople, canEdit }: Props) {
  const { t } = useI18n();
  const recent = trip.expenses.slice().sort((a, b) => b.ts - a.ts).slice(0, SHOWN);

  return (
    <>
      <div className={sectionHead}>
        <span>{t.recent}</span>
      </div>
      {recent.length > 0 ? (
        <>
          <ExpenseList trip={trip} expenses={recent} onEdit={onEdit} highlightId={fresh} />
          {trip.expenses.length > SHOWN && (
            <button type="button" className="mb-1 flex min-h-12 w-full items-center justify-center rounded-2xl bg-white font-semibold text-jade-deep" onClick={onSeeAll}>
              {t.seeAll} ({trip.expenses.length})
            </button>
          )}
        </>
      ) : trip.members.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border-[1.5px] border-dashed border-jade bg-white px-[18px] py-6 text-center">
          <b className="text-lg">{t.noPeopleTitle}</b>
          <span className="max-w-[30ch] text-sm text-ink-soft">{t.noPeopleHint}</span>
          {canEdit && <button type="button" className={button("primary", { compact: true })} onClick={onAddPeople}><FontAwesomeIcon icon={faPlus} /> {t.addPeople}</button>}
        </div>
      ) : (
        <div className="flex flex-col gap-1 rounded-2xl border-[1.5px] border-dashed border-[#c3ccc8] bg-white px-[18px] py-[22px] text-center">
          <b>{t.noExpenses}</b>
          <span className="text-sm text-ink-soft">{canEdit ? t.noExpensesHint : t.guestReadOnly}</span>
        </div>
      )}
    </>
  );
}
