"use client";

import type { TripTotals } from "@/lib/calc";
import { CATEGORIES } from "@/lib/constants";
import { localeTag } from "@/lib/dates";
import { baht, pctLabel } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { formatRange, tripProgress } from "@/lib/trip-dates";
import type { Trip } from "@/lib/types";
import { card } from "@/lib/ui";

/** Where and when, total spent, the average per person, and a bar of where the money went. */
export function TripHero({ trip, totals }: { trip: Trip; totals: TripTotals }) {
  const { t, locale } = useI18n();
  const { total, byCategory } = totals;
  const people = trip.members.length;
  const segments = CATEGORIES.map((k) => ({ k, v: byCategory[k.id] ?? 0 })).filter((s) => s.v > 0).sort((a, b) => b.v - a.v);
  const share = (v: number) => pctLabel((v / total) * 100);

  const progress = tripProgress(trip.startDate, trip.endDate, new Date());
  const progressText =
    progress?.kind === "during" ? t.tripDay(progress.day, progress.total)
    : progress?.kind === "before" ? t.tripStartsIn(progress.daysUntil)
    : progress?.kind === "after" ? t.tripEnded
    : null;
  const when = trip.startDate ? formatRange(trip.startDate, trip.endDate, localeTag(locale)) : null;

  return (
    <div className={card}>
      {when && (
        <div className="mb-2.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm text-ink-soft">
          <span>{when}</span>
          {progressText && <span className="rounded-full bg-mist px-2.5 py-0.5 text-meta font-medium text-ink-soft">{progressText}</span>}
        </div>
      )}
      <div className="text-sm text-ink-soft">{t.totalSpent}</div>
      <div className="mb-1.5 mt-0.5 text-4xl font-bold tracking-tight">{baht(total)}</div>
      <div className="flex flex-wrap gap-4 text-sm text-ink-soft">
        <span>{t.memberCount(people)}</span>
        <span>{t.average} <b className="font-semibold text-ink">{baht(people ? total / people : 0)}</b> {t.perPerson}</span>
      </div>

      {segments.length > 0 && (
        <>
          <div className="mb-2 mt-4 flex h-2.5 gap-0.5 overflow-hidden rounded-full" role="img" aria-label={segments.map((s) => `${t.categories[s.k.id]} ${share(s.v)}`).join(", ")}>
            {segments.map((s) => <i key={s.k.id} className="block min-w-1" style={{ flex: s.v, background: s.k.color }} />)}
          </div>
          <div className="flex flex-wrap gap-3.5 text-meta text-ink-soft">
            {segments.slice(0, 3).map((s) => (
              <span key={s.k.id} className="inline-flex items-center gap-1.5">
                <i className="inline-block size-[9px] rounded-[3px]" style={{ background: s.k.color }} />{t.categories[s.k.id]} {share(s.v)}
              </span>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
