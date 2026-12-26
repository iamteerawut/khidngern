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
  preview?: ReactNode;
  /** The rest of the form, scrolling under the amount. */
  children?: ReactNode;
}

/** The keypad, kept out of the scrolling form so it stays on screen. */
export function AmountKeys({ onAmount }: { onAmount: Dispatch<SetStateAction<string>> }) {
  const { t } = useI18n();
  return (
    <div className="grid grid-cols-3 gap-1 [@media(max-height:740px)]:grid-cols-6 @min-[640px]/sheet:grid-cols-12">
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

/** The big amount, with the currency menu and rate only when there is something to choose or convert. A physical keyboard works too. */
export function AmountPad({ amount, onAmount, currency, rate, thb, currencies, onCurrency, preview, children }: Props) {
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
      <div className="top-0 z-5 -mx-4 bg-mist px-4 pb-1 [@media(min-height:680px)]:sticky [@media(max-height:679px)]:contents">
        {/* The amount has its own line, so it never competes with the currency button or moves while typing. */}
        {currencies.length > 1 && <CurrencySelect value={currency} options={currencies} onChange={onCurrency} />}
        <div
          className={cx("flex min-h-11 items-center justify-center gap-2 whitespace-nowrap font-semibold tracking-tight [@media(min-height:680px)]:min-h-14", amount.length > 9 ? "text-xl" : amount.length > 7 ? "text-2xl" : "text-3xl [@media(min-height:680px)]:text-4xl")}
          aria-live="polite"
        >
          <span className="text-[0.65em] font-medium text-ink-soft">{getCurrency(currency).sym}</span>
          <span className={cx("after:ml-[3px] after:inline-block after:h-[.75em] after:w-0.5 after:animate-blink after:bg-jade after:align-middle after:content-['']", !amount && "text-ink-soft")}>
            {amount || "0"}
          </span>
        </div>
        {currency !== "THB" && (
          <div className="text-center text-sm text-sun-ink">
            {t.rateNote(currency, rate)}
            {thb > 0 && <> · ≈ {baht(thb)}</>}
          </div>
        )}
        {preview}
      </div>
      {children}
    </div>
  );
}
