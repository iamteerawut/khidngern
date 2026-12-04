"use client";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faDeleteLeft } from "@fortawesome/free-solid-svg-icons";
import { useEffect, type Dispatch, type SetStateAction } from "react";
import { nextAmount } from "@/lib/amount";
import { getCurrency } from "@/lib/constants";
import { baht } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { cx } from "@/lib/ui";
import { CurrencySelect } from "./CurrencySelect";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "⌫"];

interface Props {
  amount: string;
  onAmount: Dispatch<SetStateAction<string>>;
  currency: string;
  rate: number;
  /** The amount in baht, for the converted line. */
  thb: number;
  currencies: { code: string; rate: number }[];
  onCurrency: (code: string) => void;
}

/** Currency dropdown, the big amount, the conversion note and the keypad. A physical keyboard works too. */
export function AmountPad({ amount, onAmount, currency, rate, thb, currencies, onCurrency }: Props) {
  const { t } = useI18n();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest("input, select, textarea")) return;
      if (/^[0-9.]$/.test(e.key)) onAmount((a) => nextAmount(a, e.key));
      else if (e.key === "Backspace") onAmount((a) => nextAmount(a, "⌫"));
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onAmount]);

  return (
    <div>
      <CurrencySelect value={currency} options={currencies} onChange={onCurrency} />
      <div
        className={cx("flex min-h-[72px] items-center justify-center gap-3 font-bold tracking-tight [@media(max-height:500px)]:min-h-14", amount.length > 9 ? "text-3xl" : amount.length > 7 ? "text-4xl" : "text-5xl")}
        aria-live="polite"
      >
        <span className="text-[0.65em] font-medium text-ink-soft">{getCurrency(currency).sym}</span>
        <span className={cx("after:ml-[3px] after:inline-block after:h-[.75em] after:w-0.5 after:animate-blink after:bg-jade after:align-middle after:content-['']", !amount && "text-ink-soft")}>
          {amount || "0"}
        </span>
      </div>
      <div className="mb-2.5 text-center text-sm text-sun-ink">
        {t.rateNote(currency, rate)}
        {currency !== "THB" && thb > 0 && <> · ≈ {baht(thb)}</>}
      </div>
      <div className="mb-3.5 grid grid-cols-3 gap-1.5 [@media(max-height:500px)]:grid-cols-6">
        {KEYS.map((k) => (
          <button
            key={k}
            className="grid h-12 place-items-center rounded-xl border border-line bg-white text-xl font-medium active:bg-line [@media(max-height:500px)]:h-11"
            aria-label={k === "⌫" ? t.remove : k}
            onClick={() => onAmount((a) => nextAmount(a, k))}
          >
            {k === "⌫" ? <FontAwesomeIcon icon={faDeleteLeft} /> : k}
          </button>
        ))}
      </div>
    </div>
  );
}
