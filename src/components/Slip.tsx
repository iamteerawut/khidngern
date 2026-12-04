"use client";

import { calcTrip } from "@/lib/calc";
import { CATEGORIES } from "@/lib/constants";
import { localeTag } from "@/lib/dates";
import { baht } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { displayName } from "@/lib/me";
import { formatRange } from "@/lib/trip-dates";
import type { Trip } from "@/lib/types";
import { cx, ellipsis } from "@/lib/ui";

const dashed = "border-dashed border-[#b8c2bd]";

/** Trip recap for sharing: dates, who went, spend by category, total. */
export function Slip({ trip, meId }: { trip: Trip; meId: string | null }) {
  const { t, locale } = useI18n();
  const { total, byCategory } = calcTrip(trip);
  const dates = trip.startDate ? formatRange(trip.startDate, trip.endDate, localeTag(locale)) : "";
  const names = trip.members.map((m) => displayName(m, meId, t)).join(", ");
  const rows = CATEGORIES.filter((k) => (byCategory[k.id] ?? 0) > 0);

  return (
    <section className="mx-1 mb-6 [filter:drop-shadow(0_1px_0_#c9d1cd)_drop-shadow(0_6px_10px_rgba(23,33,43,.1))]" aria-label={t.summaryTitle}>
      <div className="slip-edge bg-slip px-5 pb-7 pt-[26px] font-mono">
        <div className={cx("flex justify-between gap-3 border-b-[1.5px] pb-3 text-meta text-ink-soft", dashed)}>
          <span className={ellipsis}>{trip.name}</span>
          {dates && <time className="shrink-0 whitespace-nowrap">{dates}</time>}
        </div>
        {names && (
          <div className="mt-4">
            <div className="font-sans text-meta font-medium text-ink-soft">{t.wentWith}</div>
            <p className="mt-1 font-sans text-base font-semibold">{names}</p>
          </div>
        )}
        <div className={cx("mt-4 border-t-[1.5px] pt-3", dashed)}>
          {rows.length === 0 && <p className="mb-2 mt-1 font-sans text-ink-soft">{t.noItems}</p>}
          {rows.map((k) => (
            <div className="flex items-baseline gap-2 py-1.5 text-base" key={k.id}>
              <span className="min-w-0 font-sans font-medium">{t.categories[k.id]}</span>
              <span className="mb-3.5 min-w-3 flex-1 self-end border-b-2 border-dotted border-[#aeb9b4]" aria-hidden />
              <span className="font-semibold">{baht(byCategory[k.id])}</span>
            </div>
          ))}
        </div>
        <div className={cx("mt-3 flex justify-between border-t-[1.5px] pt-3 text-meta text-ink-soft", dashed)}>
          <span>{t.slipTotal}</span><span className="font-semibold text-ink">{baht(total)}</span>
        </div>
      </div>
    </section>
  );
}
