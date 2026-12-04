"use client";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCircleCheck, faQrcode } from "@fortawesome/free-solid-svg-icons";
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

  const c = calcTrip(trip);
  const net = c.net[meId] ?? 0;
  const mine = settle(trip.members, c.net).filter((x) => x.from === meId || x.to === meId);
  const name = (id: string) => displayName(trip.members.find((m) => m.id === id), meId, t);
  const even = Math.abs(net) < 0.005;

  return (
    <section className={cx(card, "!mb-3")} aria-label={t.yourBalance}>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-sm text-ink-soft">{t.yourBalance}</div>
          {even ? (
            <div className="flex items-center gap-2 text-lg font-bold text-jade-deep"><FontAwesomeIcon icon={faCircleCheck} />{t.youAreEven}</div>
          ) : (
            <div className={cx("text-xl font-bold", net > 0 ? "text-jade-deep" : "text-signal")}>
              {net > 0 ? t.youGetBack(baht(net)) : t.youOwe(baht(-net))}
            </div>
          )}
        </div>
        {mine.length > MAX_ROWS && <Link href={`/trips/${trip.id}/summary`} className={textLink}>{t.settleUp}</Link>}
      </div>

      {mine.length > 0 && (
        <div className="mt-2 divide-y divide-line">
          {mine.slice(0, MAX_ROWS).map((x) => (
            <div className="flex items-center gap-3 py-2" key={x.from + x.to}>
              <span className="min-w-0 flex-1 truncate">
                <b className="font-semibold">{name(x.from)}</b> → <b className="font-semibold">{name(x.to)}</b>
              </span>
              <span className="font-semibold">{baht(x.amount)}</span>
              {canEdit && x.from === meId && (
                <button className={cx(button("primary", { compact: true }), "!h-11 !gap-1.5 !px-4")} onClick={() => onPay(x)} aria-label={t.payAria(name(x.to), baht(x.amount))}>
                  <FontAwesomeIcon icon={faQrcode} />{t.pay}
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
