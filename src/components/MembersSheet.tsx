"use client";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faQrcode, faWallet } from "@fortawesome/free-solid-svg-icons";
import { useState } from "react";
import { useI18n } from "@/lib/i18n";
import { formatPromptPayId, parsePromptPayId } from "@/lib/promptpay";
import type { ToastAction } from "@/lib/toast";
import { isMemberInUse, renamedMember, withMember, withoutMember, withPromptPayId, withPromptPayShared } from "@/lib/trip-ops";
import type { Trip } from "@/lib/types";
import { button, cx, emptyMsg, fieldLabel, textInput } from "@/lib/ui";
import { Avatar } from "./Avatar";
import { Sheet } from "./Sheet";
import { Switch } from "./Switch";
import { TrashButton } from "./TrashButton";

interface Props {
  trip: Trip;
  update: (fn: (t: Trip) => Trip) => void;
  toast: (msg: string, action?: ToastAction) => void;
  onClose: () => void;
  /** This device's owner, if chosen. */
  meId?: string | null;
  onSetMe?: (id: string | null) => void;
  readOnly?: boolean;
  /** Opens the top-up sheet so the group fund can be started without a fund card on the trip home. */
  onTopUp?: () => void;
}

export function MembersSheet({ trip, update, toast, onClose, meId, onSetMe, readOnly, onTopUp }: Props) {
  const { t } = useI18n();
  const [name, setName] = useState("");
  const [adding, setAdding] = useState<string | null>(null); // whose empty PromptPay field is showing
  const showsPromptPay = (m: Trip["members"][number]) => !readOnly && (!!m.promptPayId || adding === m.id);

  const add = () => {
    const n = name.trim();
    if (!n) return;
    update((tr) => withMember(tr, crypto.randomUUID(), n));
    setName("");
  };

  const rename = (id: string, value: string) => {
    const n = value.trim();
    if (n) update((tr) => renamedMember(tr, id, n));
  };

  const setPromptPay = (id: string, current: string | undefined, input: HTMLInputElement) => {
    const raw = input.value.trim();
    const parsed = raw ? parsePromptPayId(raw) : undefined;
    if (parsed === null) {
      toast(t.promptPayInvalid);
      input.value = current ? formatPromptPayId(current) : "";
      return;
    }
    if (parsed === current) return;
    update((tr) => withPromptPayId(tr, id, parsed));
  };

  const remove = (id: string) => {
    if (isMemberInUse(trip, id)) return toast(t.cannotRemove);
    update((tr) => withoutMember(tr, id));
  };

  return (
    <Sheet
      title={t.peopleTitle}
      onClose={onClose}
      footer={
        readOnly ? undefined : (
          // Pinned so "add a person" stays reachable however long the list gets.
          <div className="flex items-stretch gap-2">
            <input className={textInput} autoFocus={trip.members.length === 0} aria-label={t.newPersonPlaceholder} placeholder={t.newPersonPlaceholder} maxLength={20} value={name}
              onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} />
            <button type="button" className={button("primary", { compact: true })} onClick={add}>{t.add}</button>
          </div>
        )
      }
    >
      {onTopUp && (
        <div className="mb-4">
          <div className={fieldLabel}>{t.fund}</div>
          <button type="button" className={button("white", { block: true })} onClick={onTopUp}>
            <FontAwesomeIcon icon={faWallet} /> {t.topUp}
          </button>
        </div>
      )}
      {trip.members.length === 0 && <div className={emptyMsg}>{t.noPeople}</div>}
      {[...trip.members].sort((a, b) => Number(b.id === meId) - Number(a.id === meId)).map((m) => (
        <div className="mb-1.5 rounded-xl border border-line bg-white py-0.5 pl-2.5 pr-1" key={m.id}>
          <div className="flex items-center gap-2.5">
            <Avatar member={m} />
            {readOnly ? (
              <span className="min-w-0 flex-1 py-2.5 text-base">{m.name}</span>
            ) : (
              <input className="min-w-0 flex-1 bg-transparent py-2.5 text-base outline-none" aria-label={m.name} defaultValue={m.name} maxLength={20} onBlur={(e) => rename(m.id, e.target.value)} />
            )}
            {onSetMe && (
              <button
                className={cx("h-11 min-w-11 shrink-0 rounded-full border px-3 text-sm font-semibold", m.id === meId ? "border-jade bg-jade-soft text-jade-deep" : "border-line text-ink-soft")}
                aria-pressed={m.id === meId}
                aria-label={`${t.thatsMe}: ${m.name}`}
                onClick={() => onSetMe(m.id === meId ? null : m.id)}
              >
                {t.me}
              </button>
            )}
            {!readOnly && !m.promptPayId && (
              <button type="button" className="grid size-11 shrink-0 place-items-center text-ink-soft" aria-label={t.addPromptPay(m.name)} aria-expanded={adding === m.id} onClick={() => setAdding(adding === m.id ? null : m.id)}>
                <FontAwesomeIcon icon={faQrcode} />
              </button>
            )}
            {!readOnly && <TrashButton label={`${t.remove} ${m.name}`} onClick={() => remove(m.id)} />}
          </div>
          {showsPromptPay(m) && (
            <label className="mb-1.5 mr-2 flex items-center gap-2 rounded-xl bg-mist px-3 text-sm text-ink-soft focus-within:ring-2 focus-within:ring-jade/30">
              <FontAwesomeIcon icon={faQrcode} />
              <input
                key={`${m.id}-${m.promptPayId ?? ""}`}
                className="min-w-0 flex-1 bg-transparent py-2.5 text-base text-ink outline-none placeholder:text-ink-soft"
                inputMode="numeric"
                autoFocus={adding === m.id}
                aria-label={`${t.promptPay} ${m.name}`}
                placeholder={t.promptPayPlaceholder}
                defaultValue={m.promptPayId ? formatPromptPayId(m.promptPayId) : ""}
                onBlur={(e) => setPromptPay(m.id, m.promptPayId, e.target)}
              />
            </label>
          )}
          {!readOnly && m.promptPayId && (
            <Switch checked={!!m.sharePromptPay} onChange={(on) => update((tr) => withPromptPayShared(tr, m.id, on))} className="!mt-0 mb-1">
              <span>{t.sharePromptPay}<span className="sr-only">: {m.name}</span></span>
            </Switch>
          )}
        </div>
      ))}
      {trip.members.some(showsPromptPay) && <p className="mx-0.5 mt-1 text-meta text-ink-soft">{t.promptPayHint}</p>}
    </Sheet>
  );
}
