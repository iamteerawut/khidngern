import type { Dict } from "./i18n/en";
import type { Locale } from "./i18n";

export const localeTag = (l: Locale) => (l === "th" ? "th-TH" : "en-GB");

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

export function dayLabel(ts: number, locale: Locale, t: Dict) {
  const d = new Date(ts);
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(d, now)) return t.today;
  if (sameDay(d, yesterday)) return t.yesterday;
  return d.toLocaleDateString(localeTag(locale), { weekday: "short", day: "numeric", month: "short" });
}

export function groupByDay<T extends { ts: number }>(items: T[]) {
  const groups: { key: string; ts: number; items: T[] }[] = [];
  for (const it of [...items].sort((a, b) => b.ts - a.ts)) {
    const key = new Date(it.ts).toDateString();
    const g = groups[groups.length - 1];
    if (g && g.key === key) g.items.push(it);
    else groups.push({ key, ts: it.ts, items: [it] });
  }
  return groups;
}

/** The month the calendar should open on: the selected day, else a hint (trip start), else today. */
export const calendarFocus = (value: string, hint: string | undefined, today: string) =>
  value || hint || today;

/** yyyy-mm-dd in local time. */
export function toDateInput(ts: number) {
  const d = new Date(ts);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Combine a picked date with the current time of day so same-day entries keep their order. */
export function fromDateInput(value: string, base = Date.now()) {
  const [y, m, d] = value.split("-").map(Number);
  const t = new Date(base);
  return new Date(y, m - 1, d, t.getHours(), t.getMinutes(), t.getSeconds()).getTime();
}
