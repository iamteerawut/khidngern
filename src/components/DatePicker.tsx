"use client";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCalendarDay, faChevronLeft, faChevronRight } from "@fortawesome/free-solid-svg-icons";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { calendarFocus, fromDateInput, localeTag, toDateInput } from "@/lib/dates";
import { useI18n } from "@/lib/i18n";
import { cssAnchorName, placePopover, showAnchoredPopover } from "@/lib/popover";
import { button, cx, iconButton, textInputBase } from "@/lib/ui";

const daysIn = (year: number, month: number) => new Date(year, month + 1, 0).getDate();

/** Month grid in the app's language. Arrows move by day/week; PageUp/PageDown change month. */
export function DatePicker({ value, hint, onPick }: { value: string; hint?: string; onPick: (value: string) => void }) {
  const { t, locale } = useI18n();
  const tag = localeTag(locale);
  const [today] = useState(() => toDateInput(Date.now()));
  const [cursor, setCursor] = useState(() => new Date(fromDateInput(calendarFocus(value, hint, today))));
  const grid = useRef<HTMLDivElement>(null);
  const refocus = useRef(true);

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

  const lead = new Date(year, month, 1).getDay();
  const cells = [...Array<null>(lead).fill(null), ...Array.from({ length: daysIn(year, month) }, (_, i) => i + 1)];
  const weekdays = Array.from({ length: 7 }, (_, i) => new Date(2023, 0, 1 + i).toLocaleDateString(tag, { weekday: "short" }));
  const monthTitle = new Date(year, month, 1).toLocaleDateString(tag, { month: "long", year: "numeric" });

  return (
    <div className="w-full">
      <div className="mb-2 flex items-center justify-between">
        <button type="button" className={iconButton} onClick={() => byMonths(-1)} aria-label={t.prevMonth}><FontAwesomeIcon icon={faChevronLeft} /></button>
        <div className="font-bold" aria-live="polite">{monthTitle}</div>
        <button type="button" className={iconButton} onClick={() => byMonths(1)} aria-label={t.nextMonth}><FontAwesomeIcon icon={faChevronRight} /></button>
      </div>
      <div ref={grid} role="group" aria-label={monthTitle} onKeyDown={onKeyDown} className="grid grid-cols-7 gap-y-1 rounded-2xl border border-line bg-white p-2">
        {weekdays.map((w) => <div key={w} className="py-1 text-center text-meta font-medium text-ink-soft">{w}</div>)}
        {cells.map((day, i) => {
          if (day === null) return <div key={`gap-${i}`} />;
          const date = new Date(year, month, day);
          const iso = toDateInput(date.getTime());
          const on = iso === value;
          const hinted = !on && !!hint && iso === hint;
          return (
            <button
              type="button"
              key={iso}
              data-iso={iso}
              tabIndex={iso === cursorIso ? 0 : -1}
              onClick={() => onPick(iso)}
              aria-pressed={on}
              aria-label={date.toLocaleDateString(tag, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
              className={cx(
                "mx-auto grid h-12 w-full place-items-center rounded-full text-base font-medium",
                on ? "bg-jade text-white" : "hover:bg-mist",
                !on && iso === today && "border-[1.5px] border-jade text-jade-deep",
                hinted && "bg-jade-soft text-jade-deep",
              )}
            >
              {day}
            </button>
          );
        })}
      </div>
      <button type="button" className={cx(button("white", { block: true }), "mt-2")} onClick={() => onPick(today)}>{t.today}</button>
    </div>
  );
}

interface DateFieldProps {
  value: string;
  onChange: (value: string) => void;
  /** Visible label on the closed button. */
  display: string;
  "aria-label": string;
  className?: string;
  /** Month to open on when `value` is empty (e.g. trip start, for the end picker). */
  hint?: string;
  /** After a pick, e.g. open the end-date popover when creating a trip. */
  onPicked?: (value: string) => void;
  /** Increment to open the popover (used to chain start → end when creating a trip). */
  openNonce?: number;
}

/** Date button that opens a calendar popover (top layer, not a sheet). */
export function DateField({ value, onChange, display, "aria-label": ariaLabel, className, hint, onPicked, openNonce }: DateFieldProps) {
  const id = useId();
  const anchor = cssAnchorName(id);
  const trigger = useRef<HTMLButtonElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const pick = (iso: string) => {
    onChange(iso);
    inner.current?.hidePopover();
    onPicked?.(iso);
  };

  useEffect(() => {
    if (!openNonce) return;
    const panel = inner.current;
    const btn = trigger.current;
    if (!panel || !btn) return;
    // After the start-date click finishes, so that click does not light-dismiss this popover.
    const t = window.setTimeout(() => showAnchoredPopover(panel, btn), 0);
    return () => clearTimeout(t);
  }, [openNonce]);

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className={className ?? cx(textInputBase, "flex shrink-0 items-center gap-2 px-3.5 font-medium")}
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        popoverTarget={id}
        style={{ anchorName: anchor }}
      >
        <FontAwesomeIcon icon={faCalendarDay} className="text-ink-soft" />
        {display}
      </button>
      <div
        id={id}
        ref={inner}
        popover="auto"
        className="popover-panel w-[min(calc(100vw-1.5rem),23rem)] min-w-[min(calc(100vw-1.5rem),23rem)] ![position-area:block-end]"
        style={{ positionAnchor: anchor }}
        onToggle={(e) => {
          if (e.newState === "open" && inner.current && trigger.current) placePopover(inner.current, trigger.current);
        }}
      >
        <DatePicker key={`${value}|${hint ?? ""}`} value={value} hint={hint} onPick={pick} />
      </div>
    </>
  );
}
