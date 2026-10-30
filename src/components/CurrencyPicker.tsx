"use client";

import { useState } from "react";
import { CURRENCIES, getCurrency } from "@/lib/constants";
import { useI18n } from "@/lib/i18n";
import { button, chip, cx, fieldLabel, textInput } from "@/lib/ui";
import { Sheet } from "./Sheet";

interface Props {
  code: string;
  rate: number;
  onApply: (code: string, rate: number) => void;
  onCancel: () => void;
  toast: (msg: string) => void;
}

/** Choose a currency and the rate to THB (1 unit = how many baht). */
export function CurrencyPicker({ code, rate, onApply, onCancel, toast }: Props) {
  const { t } = useI18n();
  const [pick, setPick] = useState(code);
  const [text, setText] = useState(String(rate));

  const choose = (c: string) => {
    setPick(c);
    setText(String(c === code ? rate : getCurrency(c).rate));
  };
  const apply = () => {
    const r = pick === "THB" ? 1 : parseFloat(text);
    if (!(r > 0)) return toast(t.invalidRate);
    onApply(pick, r);
  };

  return (
    <Sheet title={t.currencyTitle} onClose={onCancel} footer={<button className={button("primary", { block: true })} onClick={apply}>{t.apply}</button>}>
      <div className={fieldLabel}>{t.currency}</div>
      <div className="flex flex-wrap gap-2">
        {CURRENCIES.map((c) => (
          <button key={c.code} className={cx(chip(pick === c.code, "text"), "gap-1.5")} aria-pressed={pick === c.code} onClick={() => choose(c.code)}>
            <b>{c.code}</b> {c.sym}
          </button>
        ))}
      </div>
      <label className={fieldLabel} htmlFor="rate">{t.rateLabel}</label>
      <input id="rate" className={textInput} inputMode="decimal" value={pick === "THB" ? "1" : text} disabled={pick === "THB"} onChange={(e) => setText(e.target.value)} />
      <div className="mt-2.5 text-sm text-ink-soft">{t.rateHint}</div>
    </Sheet>
  );
}
