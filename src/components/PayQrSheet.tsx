"use client";

import { useState } from "react";
import { calcTrip, settle, type Transfer } from "@/lib/calc";
import { baht } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { formatPromptPayId, maskPromptPayId, parsePromptPayId, promptPayPayload } from "@/lib/promptpay";
import type { ToastAction } from "@/lib/toast";
import { withPayment, withPromptPayId } from "@/lib/trip-ops";
import type { Trip } from "@/lib/types";
import { button, fieldLabel, textInput } from "@/lib/ui";
import { QrCode } from "./QrCode";
import { Sheet } from "./Sheet";

interface Props {
  trip: Trip;
  transfer: Transfer;
  update: (fn: (t: Trip) => Trip) => void;
  toast: (msg: string, action?: ToastAction) => void;
  canEdit: boolean;
  onClose: () => void;
}

/** A PromptPay QR for one transfer: amount and receiver are already filled in when scanned. */
export function PayQrSheet({ trip, transfer, update, toast, canEdit, onClose }: Props) {
  const { t } = useI18n();
  const to = trip.members.find((m) => m.id === transfer.to);
  const from = trip.members.find((m) => m.id === transfer.from);
  const [draft, setDraft] = useState("");
  // The trip can change while this is open (a newer shared copy arrives), so read the amount from it.
  const live = settle(trip.members, calcTrip(trip).net).find((x) => x.from === transfer.from && x.to === transfer.to);
  if (!to || !from || !live) return null;
  const amount = Math.round(live.amount * 100) / 100;

  const saveId = () => {
    const id = parsePromptPayId(draft);
    if (!id) return toast(t.promptPayInvalid);
    update((tr) => withPromptPayId(tr, to.id, id));
  };

  const markPaid = () => {
    update((tr) => withPayment(tr, { id: crypto.randomUUID(), from: from.id, to: to.id, amount, ts: Date.now() }));
    toast(t.paymentRecorded);
    onClose();
  };

  return (
    <Sheet
      title={t.payTo(to.name)}
      onClose={onClose}
      footer={
        canEdit ? (
          <>
            <button className={button("primary", { block: true })} onClick={markPaid}>{t.markPaid}</button>
            <p className="mt-2 text-center text-meta text-ink-soft">{t.cashHint}</p>
          </>
        ) : undefined
      }
    >
      <div className="mb-3 text-center">
        <div className="text-4xl font-bold tracking-tight">{baht(amount)}</div>
        <div className="text-sm text-ink-soft">{from.name} → {to.name}</div>
      </div>

      {to.promptPayId ? (
        <div className="mx-auto flex w-fit flex-col items-center gap-2 rounded-2xl border border-line bg-white p-3">
          <QrCode value={promptPayPayload(to.promptPayId, amount)} label={`${t.promptPay} ${to.name} ${baht(amount)}`} />
          <div className="text-sm font-medium">{t.promptPay} · {maskPromptPayId(to.promptPayId)}</div>
          <div className="text-meta text-ink-soft">{t.scanToPay}</div>
        </div>
      ) : (
        <div className="rounded-2xl border-[1.5px] border-dashed border-line bg-white p-4">
          <p className="text-ink-soft">{t.noPromptPay(to.name)}</p>
          {canEdit && (
            <>
              <label className={fieldLabel} htmlFor="pp-id">{t.promptPay}</label>
              <div className="flex items-stretch gap-2">
                <input id="pp-id" className={textInput} inputMode="numeric" placeholder={formatPromptPayId("0812345678")} value={draft}
                  onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === "Enter" && saveId()} />
                <button className={button("white", { compact: true })} onClick={saveId}>{t.savePromptPay}</button>
              </div>
            </>
          )}
        </div>
      )}
    </Sheet>
  );
}
