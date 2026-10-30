"use client";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faChevronLeft, faChevronRight } from "@fortawesome/free-solid-svg-icons";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { fromDateInput, localeTag, toDateInput } from "@/lib/dates";
import { useI18n } from "@/lib/i18n";
import { button, cx, iconButton } from "@/lib/ui";
import { Sheet } from "./Sheet";

interface Props {
  /** yyyy-mm-dd */
  value: string;
  onPick: (value: string) => void;
  onClose: () => void;
}

const daysIn = (year: number, month: number) => new Date(year, month + 1, 0).getDate();

/**
 * Month grid in the app's language (the native <input type="date"> popup follows the OS instead).
 * Keyboard: arrows move by day/week, Home/End jump to the start/end of the week,
 * PageUp/PageDown change month, Enter or Space picks the focused day.
 */
export function DatePickerSheet({ value, onPick, onClose }: Props) {
  const { t, locale } = useI18n();
  const tag = localeTag(locale);
  const [today] = useState(() => toDateInput(Date.now()));
  // The focused day; its month is the month on screen.
  const [cursor, setCursor] = useState(() => new Date(fromDateInput(value)));
  const grid = useRef<HTMLDivElement>(null);
  const refocus = useRef(true); // focus the cursor day after it changes (and when the sheet opens)

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const cursorIso = toDateInput(cursor.getTime());

  useEffect(() => {
    if (!refocus.current) return;
    refocus.current = false;
    grid.current?.querySelector<HTMLButtonElement>(`[data-iso="${cursorIso}"]`)?.focus();
  }, [cursorIso]);

  const goTo = (d: Date) => {
    refocus.current = true;
    setCursor(d);
  };
  const byDays = (n: number) => goTo(new Date(year, month, cursor.getDate() + n));
  const byMonths = (n: number) => goTo(new Date(year, month + n, Math.min(cursor.getDate(), daysIn(year, month + n))));

  const onKeyDown = (e: KeyboardEvent) => {
    const week = cursor.getDay();
    const move: Record<string, () => void> = {
      ArrowLeft: () => byDays(-1),
      ArrowRight: () => byDays(1),
      ArrowUp: () => byDays(-7),
      ArrowDown: () => byDays(7),
      Home: () => byDays(-week),
      End: () => byDays(6 - week),
      PageUp: () => byMonths(-1),
      PageDown: () => byMonths(1),
    };
    if (!move[e.key]) return;
    e.preventDefault();
    move[e.key]();
  };

  const lead = new Date(year, month, 1).getDay(); // weeks start on Sunday
  const cells = [...Array<null>(lead).fill(null), ...Array.from({ length: daysIn(year, month) }, (_, i) => i + 1)];
  // 2023-01-01 was a Sunday
  const weekdays = Array.from({ length: 7 }, (_, i) => new Date(2023, 0, 1 + i).toLocaleDateString(tag, { weekday: "short" }));
  const title = new Date(year, month, 1).toLocaleDateString(tag, { month: "long", year: "numeric" });

  return (
    <Sheet title={t.date} onClose={onClose} footer={<button className={button("white", { block: true })} onClick={() => onPick(today)}>{t.today}</button>}>
      <div className="mb-2 flex items-center justify-between">
        <button className={iconButton} onClick={() => byMonths(-1)} aria-label={t.prevMonth}><FontAwesomeIcon icon={faChevronLeft} /></button>
        <div className="font-bold" aria-live="polite">{title}</div>
        <button className={iconButton} onClick={() => byMonths(1)} aria-label={t.nextMonth}><FontAwesomeIcon icon={faChevronRight} /></button>
      </div>
      <div ref={grid} role="group" aria-label={title} onKeyDown={onKeyDown} className="grid grid-cols-7 gap-y-1 rounded-2xl border border-line bg-white p-2">
        {weekdays.map((w) => <div key={w} className="py-1 text-center text-meta font-medium text-ink-soft">{w}</div>)}
        {cells.map((day, i) => {
          if (day === null) return <div key={`gap-${i}`} />;
          const date = new Date(year, month, day);
          const iso = toDateInput(date.getTime());
          const on = iso === value;
          return (
            <button
              key={iso}
              data-iso={iso}
              tabIndex={iso === cursorIso ? 0 : -1} // one tab stop; arrows move within the grid
              onClick={() => onPick(iso)}
              aria-pressed={on}
              aria-label={date.toLocaleDateString(tag, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
              className={cx(
                "mx-auto grid h-11 w-full max-w-11 place-items-center rounded-full text-base font-medium",
                on ? "bg-jade text-white" : "hover:bg-mist",
                !on && iso === today && "border-[1.5px] border-jade text-jade-deep",
              )}
            >
              {day}
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}
