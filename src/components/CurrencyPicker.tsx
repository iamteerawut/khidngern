"use client";

import { CURRENCIES } from "@/lib/constants";
import { useI18n } from "@/lib/i18n";
import { chip, cx, fieldLabel } from "@/lib/ui";
import { Sheet } from "./Sheet";

interface Props {
  code: string;
  /** Limit the list to these codes (e.g. currencies on the trip). Falls back to all. */
  codes?: string[];
  /** Optional note under the chips (e.g. the trip rate for the current pick). */
  hint?: string;
  onApply: (code: string) => void;
  onCancel: () => void;
}

/** Choose a currency. The trip's rate table supplies the conversion. */
export function CurrencyPicker({ code, codes, hint, onApply, onCancel }: Props) {
  const { t } = useI18n();
  const list = codes?.length
    ? CURRENCIES.filter((c) => codes.includes(c.code))
    : CURRENCIES;

  return (
    <Sheet title={t.currencyTitle} onClose={onCancel}>
      <div className={fieldLabel}>{t.currency}</div>
      <div className="flex flex-wrap gap-2">
        {list.map((c) => (
          <button
            key={c.code}
            className={cx(chip(code === c.code, "text"), "gap-1.5")}
            aria-pressed={code === c.code}
            onClick={() => onApply(c.code)}
          >
            <b>{c.code}</b> {c.sym}
          </button>
        ))}
      </div>
      {hint && <div className="mt-3 text-sm text-ink-soft">{hint}</div>}
      <p className="mt-2.5 text-sm text-ink-soft">{t.currencyPickHint}</p>
    </Sheet>
  );
}
