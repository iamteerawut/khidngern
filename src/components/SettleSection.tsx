"use client";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCircleCheck, faQrcode, faRotateLeft } from "@fortawesome/free-solid-svg-icons";
import type { Transfer } from "@/lib/calc";
import { baht } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { displayName } from "@/lib/me";
import { isFundUnbacked } from "@/lib/trip-ops";
import type { Trip } from "@/lib/types";
import { card, cx, sectionHead } from "@/lib/ui";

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

  const mine = (x: Transfer) => x.from === meId || x.to === meId;
  const personal = transfers.filter(mine);
  const others = transfers.filter((x) => !mine(x));

  const transferRow = (x: Transfer) => {
    const hasQr = !!trip.members.find((m) => m.id === x.to)?.promptPayId;
    const action = x.from === meId || !meId ? t.pay : t.paymentDetails;
    return (
      <div className="flex flex-wrap items-center gap-2 py-2" key={JSON.stringify([x.from, x.to])}>
        <div className="min-w-0 flex-1 basis-36 [overflow-wrap:anywhere]">
          <div className="font-medium">{name(x.from)} <span aria-hidden="true">→</span><span className="sr-only">{t.pays}</span> {name(x.to)}</div>
          <div className={cx("font-semibold tabular-nums", mine(x) ? "text-xl text-jade-deep" : "text-base")}>{baht(x.amount)}</div>
        </div>
        {(canEdit || hasQr) && (
          <button
            className={cx("ml-auto flex min-h-11 items-center gap-2 rounded-full px-4 font-semibold", mine(x) ? "bg-jade text-white" : "bg-jade-soft text-jade-deep")}
            onClick={() => onPay(x)}
            aria-label={`${action}: ${name(x.from)} → ${name(x.to)} ${baht(x.amount)}`}
          >
            {hasQr && <FontAwesomeIcon icon={faQrcode} />}{action}
          </button>
        )}
      </div>
    );
  };

  const settled = !unbacked && personal.length === 0 && (meId !== null || others.length === 0);
  return (
    <>
      <h2 className={sectionHead}>{t.settleUp}</h2>
      <section className={card} aria-label={t.settleUp}>
        {unbacked && <p className="mb-1 text-sm text-signal" role="alert">{t.fundNoTopup}</p>}
        {settled && (
          <p role="status" className="flex items-center gap-2 font-semibold text-jade-deep">
            <FontAwesomeIcon icon={faCircleCheck} />
            {others.length ? t.youSettled : trip.payments.length ? t.allSettled : t.nothingToSettle}
          </p>
        )}
        {personal.length > 0 && (
          <>
            <h3 className="text-sm font-semibold text-ink-soft">{personal[0].from === meId ? t.yourPayments : t.yourReceipts}</h3>
            {personal.map(transferRow)}
          </>
        )}
        {others.length > 0 && meId && <h3 className="mt-2 border-t border-line pt-3 text-sm font-semibold text-ink-soft">{t.groupPayments}</h3>}
        {others.map(transferRow)}
        {trip.payments.length > 0 && (
          <div className="mt-2 border-t border-line pt-3">
            <h3 className="mb-1 text-meta font-medium text-ink-soft">{t.paidSection}</h3>
            {trip.payments.slice().sort((a, b) => b.ts - a.ts).map((p) => (
              <div className="flex flex-wrap items-center gap-2 py-1 text-sm text-ink-soft" key={p.id}>
                <div className="min-w-0 flex-1 basis-36 [overflow-wrap:anywhere]">
                  <div>{name(p.from)} → {name(p.to)}</div>
                  <div className="font-semibold">{baht(p.amount)}</div>
                </div>
                {canEdit && (
                  <button className="ml-auto flex min-h-11 items-center gap-1 px-2 font-semibold text-jade-deep" onClick={() => onUndo(p.id)} aria-label={`${t.undoPayment}: ${name(p.from)} → ${name(p.to)} ${baht(p.amount)}`}>
                    <FontAwesomeIcon icon={faRotateLeft} /> {t.paymentUndo}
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
