"use client";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowRight, faCircleCheck, faQrcode, faRotateLeft } from "@fortawesome/free-solid-svg-icons";
import type { Transfer } from "@/lib/calc";
import { baht } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { displayName } from "@/lib/me";
import { isFundUnbacked } from "@/lib/trip-ops";
import type { Trip } from "@/lib/types";
import { card, sectionHead } from "@/lib/ui";

interface Props {
  trip: Trip;
  meId: string | null;
  transfers: Transfer[];
  canEdit: boolean;
  onPay: (transfer: Transfer) => void;
  onUndo: (paymentId: string) => void;
}

/** Who pays whom, with PromptPay QR and already-recorded payments. */
export function SettleSection({ trip, meId, transfers, canEdit, onPay, onUndo }: Props) {
  const { t } = useI18n();
  const name = (id: string) => displayName(trip.members.find((m) => m.id === id), meId, t);
  const unbacked = isFundUnbacked(trip);

  return (
    <>
      <div className={sectionHead}><span>{t.settleUp}</span></div>
      <section className={card} aria-label={t.settleUp}>
        {unbacked && <p className="mb-1 text-sm text-signal" role="alert">{t.fundNoTopup}</p>}
        {transfers.length === 0 && !unbacked && <p className="text-ink-soft">{trip.payments.length ? t.allSettled : t.nothingToSettle}</p>}
        {transfers.map((x) => (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 py-2 first:pt-0 last:pb-0" key={x.from + x.to}>
            <span className="flex min-w-0 items-baseline gap-2 font-semibold">
              <span>{name(x.from)}</span>
              <span className="text-meta text-ink-soft"><span className="sr-only">{t.pays}</span><FontAwesomeIcon icon={faArrowRight} /></span>
              <span>{name(x.to)}</span>
            </span>
            <span className="ml-auto flex items-center gap-2">
              <span className="font-semibold">{baht(x.amount)}</span>
              {(canEdit || trip.members.find((m) => m.id === x.to)?.promptPayId) && (
                <button className="grid size-11 shrink-0 place-items-center rounded-full bg-jade text-white" onClick={() => onPay(x)} aria-label={t.payAria(name(x.to), baht(x.amount))}>
                  <FontAwesomeIcon icon={faQrcode} />
                </button>
              )}
            </span>
          </div>
        ))}
        {trip.payments.length > 0 && (
          <div className={transfers.length > 0 ? "mt-2 border-t border-line pt-2" : undefined}>
            <div className="mb-1 text-meta font-medium text-ink-soft">{t.paidSection}</div>
            {trip.payments.slice().sort((a, b) => b.ts - a.ts).map((p) => (
              <div className="flex items-center gap-2 py-1 text-sm text-ink-soft" key={p.id}>
                <FontAwesomeIcon icon={faCircleCheck} className="text-jade" />
                <span className="min-w-0 flex-1 truncate">{name(p.from)} → {name(p.to)}</span>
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
      </section>
    </>
  );
}
