"use client";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faDeleteLeft } from "@fortawesome/free-solid-svg-icons";
import { useEffect, type Dispatch, type ReactNode, type SetStateAction } from "react";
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
  /** Sits under the amount. Used for a choice that changes what the number means. */
  underAmount?: ReactNode;
  /** Who paid, the split, and the note. The keypad stays after these. */
  children?: ReactNode;
}

/** The keypad, kept out of the scrolling form so it stays on screen. */
export function AmountKeys({ onAmount }: { onAmount: Dispatch<SetStateAction<string>> }) {
  const { t } = useI18n();
  return (
    <div className="grid grid-cols-4 gap-1.5 @min-[360px]/sheet:grid-cols-6 @min-[640px]/sheet:grid-cols-12">
      {KEYS.map((k) => (
        <button
          key={k}
          type="button"
          className="grid h-11 place-items-center rounded-xl border border-line bg-white text-xl font-medium active:bg-line"
          aria-label={k === "⌫" ? t.remove : k}
          onClick={() => onAmount((a) => nextAmount(a, k))}
        >
          {k === "⌫" ? <FontAwesomeIcon icon={faDeleteLeft} /> : k}
        </button>
      ))}
    </div>
  );
}

/** Currency dropdown, the big amount, and the conversion note. A physical keyboard works too. */
export function AmountPad({ amount, onAmount, currency, rate, thb, currencies, onCurrency, underAmount, children }: Props) {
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
      <div className="sticky top-0 z-5 -mx-4 bg-mist px-4 pb-1">
        <div className="flex items-center gap-2">
          <CurrencySelect compact value={currency} options={currencies} onChange={onCurrency} />
          <div
            className={cx("flex min-h-14 min-w-0 flex-1 items-center justify-end gap-2 font-bold tracking-tight", amount.length > 9 ? "text-2xl" : amount.length > 7 ? "text-3xl" : "text-4xl")}
            aria-live="polite"
          >
            <span className="text-[0.65em] font-medium text-ink-soft">{getCurrency(currency).sym}</span>
            <span className={cx("after:ml-[3px] after:inline-block after:h-[.75em] after:w-0.5 after:animate-blink after:bg-jade after:align-middle after:content-['']", !amount && "text-ink-soft")}>
              {amount || "0"}
            </span>
          </div>
        </div>
        <div className="text-center text-sm text-sun-ink">
          {t.rateNote(currency, rate)}
          {currency !== "THB" && thb > 0 && <> · ≈ {baht(thb)}</>}
        </div>
        {underAmount}
      </div>
      {children}
    </div>
  );
}
