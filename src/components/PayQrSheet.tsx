"use client";

import { useState } from "react";
import { calcTrip, settle, type Transfer } from "@/lib/calc";
import { baht } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { formatPromptPayId, maskPromptPayId, parsePromptPayId, promptPayPayload } from "@/lib/promptpay";
import type { ToastAction } from "@/lib/toast";
import { withoutPayment, withPayment, withPromptPayId } from "@/lib/trip-ops";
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
    const id = crypto.randomUUID();
    update((tr) => withPayment(tr, { id, from: from.id, to: to.id, amount, ts: Date.now() }));
    toast(t.paymentRecorded, { label: t.paymentUndo, run: () => update((tr) => withoutPayment(tr, id)) });
    onClose();
  };

  return (
    <Sheet
      title={t.paymentDetails}
      onClose={onClose}
      footer={
        canEdit ? (
          <>
            <p className="mb-2 text-center text-meta text-ink-soft">{t.manualPayment}</p>
            <button className={button("primary", { block: true })} onClick={markPaid}>{t.markPaid}</button>
          </>
        ) : undefined
      }
    >
      <div className="mb-3 text-center">
        <div className="text-[clamp(1.5rem,7.5vw,2.25rem)] font-bold tracking-tight [overflow-wrap:anywhere]">{baht(amount)}</div>
        <div className="font-semibold [overflow-wrap:anywhere]">{from.name} → {to.name}</div>
      </div>

      {to.promptPayId ? (
        <div className="mx-auto flex w-fit max-w-full text-center [&>svg]:h-auto [&>svg]:max-w-full flex-col items-center gap-2 rounded-2xl border border-line bg-white p-3">
          <QrCode value={promptPayPayload(to.promptPayId, amount)} label={`${t.promptPay} ${to.name} ${baht(amount)}`} />
          <div className="text-sm font-medium">{t.promptPay} · {maskPromptPayId(to.promptPayId)}</div>
          <div className="text-meta text-ink-soft">{t.scanToPay}</div>
          <p className="max-w-64 text-meta text-sun-ink">{t.checkRecipient}</p>
        </div>
      ) : (
        <div className="rounded-2xl border-[1.5px] border-dashed border-line bg-white p-4">
          <p className="text-ink-soft">{t.noPromptPay(to.name)}</p>
          {canEdit && (
            <>
              <label className={fieldLabel} htmlFor="pp-id">{t.promptPay}</label>
              <div className="flex items-stretch gap-2">
                <input id="pp-id" className={`min-w-0 ${textInput}`} inputMode="numeric" placeholder={formatPromptPayId("0812345678")} value={draft}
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
