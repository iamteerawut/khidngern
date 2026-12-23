"use client";

import { useState } from "react";
import { localeTag } from "@/lib/dates";
import { baht } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { ToastAction } from "@/lib/toast";
import { canRemoveTopup, withoutTopup, withTopup } from "@/lib/trip-ops";
import type { FundEntry, Trip } from "@/lib/types";
import { button, emptyMsg, fieldLabel, rows, textInput } from "@/lib/ui";
import { ListRow } from "./ListRow";
import { MemberChip } from "./MemberChip";
import { Sheet } from "./Sheet";
import { TrashButton } from "./TrashButton";

interface Props {
  trip: Trip;
  update: (fn: (t: Trip) => Trip) => void;
  toast: (msg: string, action?: ToastAction) => void;
  onClose: () => void;
}

export function TopupSheet({ trip, update, toast, onClose }: Props) {
  const { t, locale } = useI18n();
  const [memberId, setMemberId] = useState(trip.members[0]?.id ?? "");
  const [amount, setAmount] = useState("");
  const hasPeople = trip.members.length > 0;

  const save = () => {
    const v = parseFloat(amount);
    if (!(v > 0) || !memberId) return toast(t.topUpInvalid);
    update((tr) => withTopup(tr, { id: crypto.randomUUID(), memberId, amount: v, ts: Date.now() }));
    onClose();
  };

  const remove = (entry: FundEntry) => {
    if (!canRemoveTopup(trip, entry.id)) return toast(t.cannotRemoveTopup);
    update((tr) => withoutTopup(tr, entry.id));
    toast(t.topUpRemoved, { label: t.undo, run: () => update((tr) => withTopup(tr, entry)) });
  };

  return (
    <Sheet title={t.topUpTitle} onClose={onClose}
      footer={hasPeople && <button className={button("primary", { block: true })} onClick={save}>{t.topUpAction}</button>}>
      {!hasPeople ? (
        <div className={emptyMsg}>{t.topUpNeedPeople}</div>
      ) : (
        <>
          <div className={fieldLabel}>{t.whoTopsUp}</div>
          <div className="flex flex-wrap gap-2">
            {trip.members.map((m) => (
              <MemberChip key={m.id} member={m} on={memberId === m.id} onClick={() => setMemberId(m.id)} />
            ))}
          </div>
          <label className={fieldLabel} htmlFor="topup-amt">{t.amountBaht}</label>
          <input id="topup-amt" className={textInput} inputMode="decimal" placeholder="0.00" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </>
      )}
      {trip.fund.length > 0 && (
        <>
          <div className={fieldLabel}>{t.topUpHistory}</div>
          <div className={rows}>
            {trip.fund.slice().reverse().map((f) => (
              <ListRow
                key={f.id}
                title={trip.members.find((m) => m.id === f.memberId)?.name ?? "?"}
                sub={new Date(f.ts).toLocaleDateString(localeTag(locale))}
                amount={`+${baht(f.amount)}`}
                positive
                trailing={<TrashButton label={t.remove} onClick={() => remove(f)} />}
              />
            ))}
          </div>
        </>
      )}
    </Sheet>
  );
}
