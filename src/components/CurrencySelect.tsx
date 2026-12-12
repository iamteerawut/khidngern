"use client";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faChevronDown, faMoneyBillTransfer } from "@fortawesome/free-solid-svg-icons";
import { useId, useRef, useState, type KeyboardEvent } from "react";
import { useI18n } from "@/lib/i18n";
import { placePopover } from "@/lib/popover";
import { currencySelect, cx } from "@/lib/ui";

interface Option {
  code: string;
  rate: number;
}

interface Props {
  value: string;
  options: Option[];
  onChange: (code: string) => void;
  /** Sit beside the amount instead of on its own centred row. */
  compact?: boolean;
}

/** Currency listbox in a popover so Firefox gets the same styled menu as Chrome. */
export function CurrencySelect({ value, options, onChange, compact }: Props) {
  const { t } = useI18n();
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const current = options.find((c) => c.code === value) ?? options[0];

  const pick = (code: string) => {
    onChange(code);
    pop.current?.hidePopover();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const items = [...(pop.current?.querySelectorAll<HTMLButtonElement>('[role="option"]') ?? [])];
    const i = Math.max(0, items.indexOf(document.activeElement as HTMLButtonElement));
    const go = (n: number) => {
      e.preventDefault();
      items[n]?.focus();
    };
    if (e.key === "ArrowDown") go(Math.min(items.length - 1, i + 1));
    else if (e.key === "ArrowUp") go(Math.max(0, i - 1));
    else if (e.key === "Home") go(0);
    else if (e.key === "End") go(items.length - 1);
  };

  return (
    <div className={compact ? "shrink-0" : "mx-auto mb-1 flex justify-center"}>
      <button
        ref={trigger}
        type="button"
        className={cx(currencySelect, compact && "min-w-0 px-3")}
        aria-label={t.currency}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={id}
        popoverTarget={id}
      >
        <FontAwesomeIcon icon={faMoneyBillTransfer} />
        {current ? t.rateChip(current.code, current.rate) : t.currency}
        <FontAwesomeIcon icon={faChevronDown} className="text-xs" />
      </button>
      <div
        id={id}
        ref={pop}
        popover="auto"
        role="listbox"
        aria-label={t.currency}
        onKeyDown={onKeyDown}
        className="popover-panel min-w-56 p-1.5"
        onToggle={(e) => {
          const shown = e.newState === "open";
          setOpen(shown);
          if (!shown || !pop.current || !trigger.current) return;
          placePopover(pop.current, trigger.current);
          pop.current.querySelector<HTMLButtonElement>('[aria-selected="true"]')?.focus();
        }}
      >
        {options.map((c) => (
          <button
            type="button"
            key={c.code}
            role="option"
            aria-selected={c.code === value}
            className={cx(
              "flex min-h-11 w-full items-center gap-2 rounded-[14px] px-3 py-2 text-left font-medium",
              c.code === value ? "bg-jade-soft font-semibold text-jade-deep" : "text-ink hover:bg-mist",
            )}
            onClick={() => pick(c.code)}
          >
            <b>{c.code}</b>
            <span className="text-sm font-normal text-ink-soft">{t.rateNote(c.code, c.rate)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
