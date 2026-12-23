"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { settle, type TripTotals } from "@/lib/calc";
import { localeTag } from "@/lib/dates";
import { baht } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { displayName } from "@/lib/me";
import { formatRange, tripProgress } from "@/lib/trip-dates";
import type { Trip } from "@/lib/types";
import { card, cx, textLink } from "@/lib/ui";

/** The balance first, then the smaller trip total, then whatever is passed in (the people row). */
export function TripHero({ trip, totals, meId, children }: { trip: Trip; totals: TripTotals; meId: string | null; children?: ReactNode }) {
  const { t, locale } = useI18n();
  const { total } = totals;
  const hasActivity = trip.expenses.length > 0 || trip.payments.length > 0;
  const net = meId ? totals.net[meId] ?? 0 : 0;
  const even = Math.abs(net) < 0.005;
  const transfers = settle(trip.members, totals.net);
  const name = (id: string) => displayName(trip.members.find((m) => m.id === id), meId, t);

  const progress = tripProgress(trip.startDate, trip.endDate, new Date());
  // A one-day trip has nothing to say with "Day 1 of 1".
  const progressText =
    progress?.kind === "during" && progress.total > 1 ? t.tripDay(progress.day, progress.total)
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

      {hasActivity && meId && (
        <>
          <div className="text-sm text-ink-soft">{t.yourBalance}</div>
          <div className={cx("mt-0.5 text-3xl font-bold tracking-tight", even || net > 0 ? "text-jade-deep" : "text-signal")}>
            {even ? t.youAreEven : net > 0 ? t.youGetBack(baht(net)) : t.youOwe(baht(-net))}
          </div>
          <div className="mb-3 mt-1 text-sm">
            {transfers.length > 0 && <Link href={`/trips/${trip.id}/summary`} className={textLink}>{t.seeWhoPays}</Link>}
          </div>
        </>
      )}
      {hasActivity && !meId && (
        <>
          <div className="text-sm text-ink-soft">{t.settleUp}</div>
          {transfers.length === 0 ? (
            <div className="mb-3 mt-0.5 text-3xl font-bold tracking-tight text-jade-deep">{t.youAreEven}</div>
          ) : (
            <div className="mb-3 mt-0.5">
              {transfers.slice(0, 2).map((x) => (
                <div className="text-2xl font-bold tracking-tight" key={x.from + x.to}>
                  {name(x.from)} <span className="text-base font-semibold text-ink-soft">{t.pays}</span> {name(x.to)} {baht(x.amount)}
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {hasActivity ? (
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-sm text-ink-soft">{t.totalSpent}</span>
          <span className="text-xl font-bold tracking-tight">{baht(total)}</span>
        </div>
      ) : (
        <>
          <div className="text-sm text-ink-soft">{t.totalSpent}</div>
          <div className="mt-0.5 text-4xl font-bold tracking-tight">{baht(total)}</div>
        </>
      )}
      {children}
    </div>
  );
}
