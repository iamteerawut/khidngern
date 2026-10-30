"use client";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faBuildingColumns, faChevronDown, faChevronUp, faCreditCard, faMoneyBill1 } from "@fortawesome/free-solid-svg-icons";
import { useState } from "react";
import { useI18n } from "@/lib/i18n";
import type { PayMethod } from "@/lib/types";
import { chip, cx, fieldLabel, textInput } from "@/lib/ui";

interface Props {
  method?: PayMethod;
  onMethod: (m: PayMethod | undefined) => void;
  place: string;
  onPlace: (p: string) => void;
}

const METHODS = [
  { id: "cash" as const, icon: faMoneyBill1 },
  { id: "card" as const, icon: faCreditCard },
  { id: "transfer" as const, icon: faBuildingColumns },
];

/** The optional details of an expense, tucked away so the fast path stays fast: how it was paid and where. */
export function ExpenseExtras({ method, onMethod, place, onPlace }: Props) {
  const { t } = useI18n();
  const [open, setOpen] = useState(!!method || !!place);
  const labels = { cash: t.methodCash, card: t.methodCard, transfer: t.methodTransfer };

  return (
    <div className="mt-1">
      <button className="flex min-h-11 w-full items-center justify-between px-0.5 text-sm font-medium text-ink-soft" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span>{open ? t.fewerDetails : t.moreDetails}</span>
        <FontAwesomeIcon icon={open ? faChevronUp : faChevronDown} className="text-xs" />
      </button>
      {open && (
        <div>
          <div className={fieldLabel}>{t.paidWith}</div>
          <div className="flex flex-wrap gap-2" role="group" aria-label={t.paidWith}>
            {METHODS.map((m) => (
              <button key={m.id} className={cx(chip(method === m.id, "text"), "gap-2")} aria-pressed={method === m.id} onClick={() => onMethod(method === m.id ? undefined : m.id)}>
                <FontAwesomeIcon icon={m.icon} className="text-ink-soft" />{labels[m.id]}
              </button>
            ))}
          </div>

          <label className={fieldLabel} htmlFor="expense-place">{t.place}</label>
          <input id="expense-place" className={textInput} value={place} maxLength={80} placeholder={t.placePlaceholder} onChange={(e) => onPlace(e.target.value)} />
        </div>
      )}
    </div>
  );
}
