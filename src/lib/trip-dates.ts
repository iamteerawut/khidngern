/** yyyy-mm-dd -> a Date at local midnight. */
const parseDay = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
};

const DAY_MS = 86_400_000;
const daysBetween = (from: Date, to: Date) => Math.round((to.getTime() - from.getTime()) / DAY_MS);
const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

export type TripProgress =
  | { kind: "before"; daysUntil: number }
  | { kind: "during"; day: number; total: number }
  | { kind: "after" };

/** Where "today" falls in the trip. With only a start date, the trip is treated as a single day long until an end is set. */
export function tripProgress(startDate: string | undefined, endDate: string | undefined, now: Date): TripProgress | null {
  if (!startDate) return null;
  const start = parseDay(startDate);
  const end = endDate ? parseDay(endDate) : start;
  const today = midnight(now);
  if (today < start) return { kind: "before", daysUntil: daysBetween(today, start) };
  if (today > end) return { kind: "after" };
  return { kind: "during", day: daysBetween(start, today) + 1, total: daysBetween(start, end) + 1 };
}

/** "Day 3" for an expense on that day of the trip; undefined before the trip starts or with no start date. */
export function dayNumber(ts: number, startDate: string | undefined): number | undefined {
  if (!startDate) return undefined;
  const n = daysBetween(parseDay(startDate), midnight(new Date(ts))) + 1;
  return n >= 1 ? n : undefined;
}

/** "12–18 Nov 2026", or "28 Nov – 3 Dec 2026"; a single day if there is no end. */
export function formatRange(startDate: string, endDate: string | undefined, tag: string): string {
  const start = parseDay(startDate);
  const opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" };
  if (!endDate || endDate === startDate) return new Intl.DateTimeFormat(tag, opts).format(start);
  return new Intl.DateTimeFormat(tag, opts).formatRange(start, parseDay(endDate));
}
