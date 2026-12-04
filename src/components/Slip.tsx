"use client";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowRight, faCircleCheck, faQrcode, faRotateLeft } from "@fortawesome/free-solid-svg-icons";
import type { Transfer } from "@/lib/calc";
import { localeTag } from "@/lib/dates";
import { baht } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { displayName } from "@/lib/me";
import type { Trip } from "@/lib/types";
import { cx, ellipsis } from "@/lib/ui";

interface Props {
  trip: Trip;
  meId: string | null;
  total: number;
  transfers: Transfer[];
  canEdit: boolean;
  onPay: (transfer: Transfer) => void;
  onUndo: (paymentId: string) => void;
}

const dashed = "border-dashed border-[#b8c2bd]";

/** The settle-up receipt: who pays whom, what has been paid already, and the trip total. */
export function Slip({ trip, meId, total, transfers, canEdit, onPay, onUndo }: Props) {
  const { t, locale } = useI18n();
  const name = (id: string) => displayName(trip.members.find((m) => m.id === id), meId, t);

  return (
    <section className="mx-1 mb-6 [filter:drop-shadow(0_1px_0_#c9d1cd)_drop-shadow(0_6px_10px_rgba(23,33,43,.1))]" aria-label={t.settleUp}>
      <div className="slip-edge bg-slip px-5 pb-7 pt-[26px] font-mono">
        <div className={cx("flex justify-between gap-3 border-b-[1.5px] pb-3 text-meta text-ink-soft", dashed)}>
          <span className={ellipsis}>{trip.name}</span>
          <time className="shrink-0 whitespace-nowrap">{new Date().toLocaleDateString(localeTag(locale), { day: "numeric", month: "short", year: "numeric" })}</time>
        </div>
        <h2 className="mb-2.5 mt-4 font-sans text-xl font-bold">{t.settleUp}</h2>
        {transfers.length === 0 && <p className="mb-2 mt-1 font-sans text-ink-soft">{trip.payments.length ? t.allSettled : t.nothingToSettle}</p>}
        {transfers.map((x) => (
          // Names, then dots, amount and the pay button. On a narrow screen with long names the second group wraps to its own line.
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 py-2 text-base" key={x.from + x.to}>
            <span className="flex min-w-0 items-baseline gap-2 font-sans font-semibold">
              <span>{name(x.from)}</span>
              <span className="text-meta text-ink-soft"><span className="sr-only">{t.pays}</span><FontAwesomeIcon icon={faArrowRight} /></span>
              <span>{name(x.to)}</span>
            </span>
            <span className="flex min-w-[11rem] flex-auto items-center gap-2">
              <span className="mb-3.5 min-w-3 flex-1 self-end border-b-2 border-dotted border-[#aeb9b4]" aria-hidden />
              <span className="font-semibold">{baht(x.amount)}</span>
              {canEdit && (
                <button className="grid size-11 shrink-0 place-items-center rounded-full bg-jade text-white" onClick={() => onPay(x)} aria-label={t.payAria(name(x.to), baht(x.amount))}>
                  <FontAwesomeIcon icon={faQrcode} />
                </button>
              )}
            </span>
          </div>
        ))}
        {trip.payments.length > 0 && (
          <div className={cx("mt-3 border-t-[1.5px] pt-2", dashed)}>
            <div className="mb-1 font-sans text-meta font-medium text-ink-soft">{t.paidSection}</div>
            {trip.payments.slice().sort((a, b) => b.ts - a.ts).map((p) => (
              <div className="flex items-center gap-2 py-1 text-sm text-ink-soft" key={p.id}>
                <FontAwesomeIcon icon={faCircleCheck} className="text-jade" />
                <span className="min-w-0 flex-1 truncate font-sans">{name(p.from)} → {name(p.to)}</span>
                <span>{baht(p.amount)}</span>
                {canEdit && (
                  <button className="-my-1 grid size-11 shrink-0 place-items-center rounded-full" onClick={() => onUndo(p.id)} aria-label={`${t.undoPayment}: ${name(p.from)} → ${name(p.to)}`}>
                    <FontAwesomeIcon icon={faRotateLeft} />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
        <div className={cx("mt-3 flex justify-between border-t-[1.5px] pt-3 text-meta text-ink-soft", dashed)}>
          <span>{t.slipTotal}</span><span className="font-semibold text-ink">{baht(total)}</span>
        </div>
      </div>
    </section>
  );
}
