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
import { card, textLink } from "@/lib/ui";
import { PersonalBalance } from "./PersonalBalance";

/** The balance first, then the smaller trip total, then whatever is passed in (the people row). */
export function TripHero({ trip, totals, meId, children }: { trip: Trip; totals: TripTotals; meId: string | null; children?: ReactNode }) {
  const { t, locale } = useI18n();
  const { total } = totals;
  const hasActivity = trip.expenses.length > 0 || trip.payments.length > 0;
  const net = meId ? totals.net[meId] ?? 0 : 0;
  const transfers = settle(trip.members, totals.net);
  const name = (id: string) => displayName(trip.members.find((m) => m.id === id), meId, t);

  const progress = trip.status === "closed" ? null : tripProgress(trip.startDate, trip.endDate, new Date());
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
          <div className="text-2xl min-[420px]:text-3xl tracking-tight">
            <PersonalBalance net={net} />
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
            <div className="mb-3 mt-0.5 space-y-1.5">
              {transfers.slice(0, 2).map((x) => (
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 wrap-anywhere text-xl font-bold tracking-tight" key={x.from + x.to}>
                  <span>{name(x.from)} <span className="text-base font-semibold text-ink-soft">{t.pays}</span> {name(x.to)}</span>
                  <span className="ml-auto">{baht(x.amount)}</span>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {hasActivity ? (
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <span className="text-sm text-ink-soft">{t.totalSpent}</span>
          <span className="ml-auto wrap-anywhere text-xl font-bold tracking-tight">{baht(total)}</span>
        </div>
      ) : (
        <>
          <div className="text-sm text-ink-soft">{t.totalSpent}</div>
          <div className="mt-0.5 wrap-anywhere text-4xl font-bold tracking-tight">{baht(total)}</div>
        </>
      )}
      {children}
    </div>
  );
}
