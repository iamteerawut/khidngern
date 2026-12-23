"use client";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faQrcode } from "@fortawesome/free-solid-svg-icons";
import Link from "next/link";
import { calcTrip, settle, type Transfer } from "@/lib/calc";
import { baht } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { displayName } from "@/lib/me";
import type { Trip } from "@/lib/types";
import { button, card, cx, textLink } from "@/lib/ui";

const MAX_ROWS = 3;

/** What the device owner owes or is owed, with a one-tap Pay for the transfers they need to make. */
export function MyBalance({ trip, meId, canEdit, onPay }: { trip: Trip; meId: string; canEdit: boolean; onPay: (t: Transfer) => void }) {
  const { t } = useI18n();
  if (trip.expenses.length === 0 && trip.payments.length === 0) return null;

  const mine = settle(trip.members, calcTrip(trip).net).filter((x) => x.from === meId || x.to === meId);
  if (mine.length === 0) return null;
  const name = (id: string) => displayName(trip.members.find((m) => m.id === id), meId, t);

  return (
    <section className={cx(card, "!mb-3")} aria-label={t.settleUp}>
      <div className="flex items-center justify-between gap-3">
        <div className="text-sm text-ink-soft">{t.settleUp}</div>
        {mine.length > MAX_ROWS && <Link href={`/trips/${trip.id}/summary`} className={textLink}>{t.summary}</Link>}
      </div>
      <div className="divide-y divide-line">
          {mine.slice(0, MAX_ROWS).map((x) => (
            <div className="flex items-center gap-3 py-2" key={x.from + x.to}>
              <span className="min-w-0 flex-1 truncate">
                <b className="font-semibold">{name(x.from)}</b> → <b className="font-semibold">{name(x.to)}</b>
              </span>
              <span className="font-semibold">{baht(x.amount)}</span>
              {x.from === meId && (canEdit || trip.members.find((m) => m.id === x.to)?.promptPayId) && (
                <button className={cx(button("primary", { compact: true }), "!h-11 !gap-1.5 !px-4")} onClick={() => onPay(x)} aria-label={t.payAria(name(x.to), baht(x.amount))}>
                  <FontAwesomeIcon icon={faQrcode} />{t.pay}
                </button>
              )}
            </div>
          ))}
      </div>
    </section>
  );
}
