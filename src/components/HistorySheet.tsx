"use client";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faMagnifyingGlass } from "@fortawesome/free-solid-svg-icons";
import { useEffect, useRef, useState } from "react";
import { CATEGORIES } from "@/lib/constants";
import { baht } from "@/lib/format";
import { filterExpenses } from "@/lib/history-filter";
import { expenseName, useI18n } from "@/lib/i18n";
import type { CategoryId, Expense, Trip } from "@/lib/types";
import { chip, cx, emptyMsg, scrollRow, textLink } from "@/lib/ui";
import { CategoryIcon } from "./CategoryIcon";
import { ExpenseList } from "./ExpenseList";
import { MemberChip } from "./MemberChip";
import { Sheet } from "./Sheet";

/** Every expense, with search and filters by category and person. */
export function HistorySheet({ trip, onEdit, onClose, covered, highlightId }: { trip: Trip; onEdit: (e: Expense) => void; onClose: () => void; covered?: boolean; highlightId?: string | null }) {
  const { t } = useI18n();
  const listRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CategoryId>();
  const [memberId, setMemberId] = useState<string>();

  useEffect(() => {
    if (covered || !highlightId) return;
    listRef.current?.querySelector(`[data-expense-id="${CSS.escape(highlightId)}"]`)?.scrollIntoView({ block: "nearest" });
  }, [covered, highlightId]);

  const name = (id?: string) => trip.members.find((m) => m.id === id)?.name ?? "";
  const describe = (e: Expense) =>
    [expenseName(e, t), t.categories[e.category], e.place, e.paidBack ? t.paidBackShort : undefined, e.payer === "fund" ? t.fund : name(e.payer), ...e.split.map((id) => name(id)), e.amount, e.thb.toFixed(2), baht(e.thb)].filter(Boolean).join(" ");

  const shown = filterExpenses(trip.expenses, { query, category, memberId }, describe);
  const filtering = query.trim() !== "" || !!category || !!memberId;
  const present = CATEGORIES.filter((k) => trip.expenses.some((e) => e.category === k.id));

  return (
    <Sheet title={t.historyTitle(trip.expenses.length)} onClose={onClose} covered={covered}>
      {trip.expenses.length === 0 ? (
        <div className={emptyMsg}>{t.noExpenses}</div>
      ) : (
        <>
          <label className="relative mb-2 block">
            <span className="sr-only">{t.searchPlaceholder}</span>
            <FontAwesomeIcon icon={faMagnifyingGlass} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-soft" />
            <input
              type="search"
              className="min-h-[50px] w-full rounded-[14px] border-[1.5px] border-line bg-white py-3 pl-11 pr-4 text-base focus:border-jade focus:outline-none focus:ring-[3px] focus:ring-jade/20"
              placeholder={t.searchPlaceholder}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <div className={cx(scrollRow, "mb-1")} role="group" aria-label={t.filterByCategory}>
            {present.map((k) => (
              <button key={k.id} className={cx(chip(category === k.id, "text"), "gap-2")} aria-pressed={category === k.id} onClick={() => setCategory(category === k.id ? undefined : k.id)}>
                <CategoryIcon category={k} /> {t.categories[k.id]}
              </button>
            ))}
          </div>
          <div className={cx(scrollRow, "mb-2")} role="group" aria-label={t.filterByPerson}>
            {trip.members.map((m) => <MemberChip key={m.id} member={m} on={memberId === m.id} onClick={() => setMemberId(memberId === m.id ? undefined : m.id)} />)}
          </div>
          {filtering && (
            <div className="mb-3 flex items-center justify-between text-sm text-ink-soft">
              <span role="status">{t.showingOf(shown.length, trip.expenses.length)}</span>
              <button className={textLink} onClick={() => { setQuery(""); setCategory(undefined); setMemberId(undefined); }}>{t.clearFilters}</button>
            </div>
          )}
          {shown.length === 0 ? <div className={emptyMsg}>{t.noMatches}</div> : <div ref={listRef}><ExpenseList trip={trip} expenses={shown} onEdit={onEdit} highlightId={highlightId} /></div>}
        </>
      )}
    </Sheet>
  );
}
