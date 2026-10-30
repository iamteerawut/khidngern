"use client";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCalendarDay, faMoneyBillTransfer } from "@fortawesome/free-solid-svg-icons";
import { useState } from "react";
import { getCurrency } from "@/lib/constants";
import { toDateInput } from "@/lib/dates";
import { useI18n } from "@/lib/i18n";
import { formatRange } from "@/lib/trip-dates";
import { useToast } from "@/lib/toast";
import type { TripDetails } from "@/lib/types";
import { button, cx, fieldLabel, textInput, textInputBase } from "@/lib/ui";
import { CurrencyPicker } from "./CurrencyPicker";
import { DatePickerSheet } from "./DatePickerSheet";
import { Sheet } from "./Sheet";

interface Props {
  title: string;
  submitLabel: string;
  initial: TripDetails;
  onSubmit: (details: TripDetails) => void;
  onClose: () => void;
}

/** The name, dates, and default currency of a trip, for creating one or editing it. Everything but the name is optional. */
export function TripDetailsSheet({ title, submitLabel, initial: trip, onSubmit, onClose }: Props) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const [name, setName] = useState(trip.name);
  const [startDate, setStartDate] = useState(trip.startDate);
  const [endDate, setEndDate] = useState(trip.endDate);
  const [currency, setCurrency] = useState(trip.currency);
  const [rate, setRate] = useState(trip.rate);
  const [picking, setPicking] = useState<"start" | "end" | "currency" | null>(null);
  const [today] = useState(() => toDateInput(Date.now()));

  if (picking === "start" || picking === "end") {
    const set = picking === "start" ? setStartDate : setEndDate;
    return <DatePickerSheet value={(picking === "start" ? startDate : endDate) ?? startDate ?? today} onPick={(d) => { set(d); setPicking(null); }} onClose={() => setPicking(null)} />;
  }
  if (picking === "currency") {
    return (
      <CurrencyPicker
        code={currency ?? "THB"}
        rate={rate ?? 1}
        toast={toast}
        onCancel={() => setPicking(null)}
        onApply={(c, r) => { setCurrency(c === "THB" ? undefined : c); setRate(c === "THB" ? undefined : r); setPicking(null); }}
      />
    );
  }

  const badRange = !!startDate && !!endDate && endDate < startDate;
  const canSave = name.trim() !== "" && !badRange;

  const save = () => {
    onSubmit({ name: name.trim(), startDate, endDate: startDate ? endDate : undefined, currency, rate });
  };

  const dateButton = (which: "start" | "end", value: string | undefined, label: string) => (
    <div className="flex-1">
      <div className={fieldLabel}>{label}</div>
      <div className="flex items-stretch gap-1.5">
        <button className={cx(textInputBase, "flex min-w-0 flex-1 items-center gap-2 px-3 text-left", value ? "font-medium" : "text-ink-soft")} onClick={() => setPicking(which)}>
          <FontAwesomeIcon icon={faCalendarDay} className="text-ink-soft" />
          <span className="truncate">{value ? formatRange(value, undefined, locale === "th" ? "th-TH" : "en-GB") : t.chooseDate}</span>
        </button>
        {value && (which === "end" || !endDate) && (
          <button className="min-h-11 px-2 text-sm font-semibold text-jade-deep" onClick={() => (which === "start" ? setStartDate(undefined) : setEndDate(undefined))}>{t.clear}</button>
        )}
      </div>
    </div>
  );

  return (
    <Sheet title={title} onClose={onClose} footer={<button className={button("primary", { block: true })} disabled={!canSave} onClick={save}>{submitLabel}</button>}>
      <label className={fieldLabel} htmlFor="trip-name">{t.tripName}</label>
      <input id="trip-name" className={textInput} autoFocus={!trip.name} placeholder={t.tripNamePlaceholder} value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && canSave && save()} />

      <div className="flex gap-3">
        {dateButton("start", startDate, t.startDate)}
        {startDate && dateButton("end", endDate, t.endDate)}
      </div>
      {badRange && <p className="mx-0.5 mt-2 text-sm text-signal" role="alert">{t.endBeforeStart}</p>}

      <div className={fieldLabel}>{t.defaultCurrency}</div>
      <button className={cx(textInputBase, "flex w-full items-center gap-2 px-4 text-left font-medium")} onClick={() => setPicking("currency")}>
        <FontAwesomeIcon icon={faMoneyBillTransfer} className="text-ink-soft" />
        {currency ? t.rateChip(currency, rate ?? 1) : `${getCurrency("THB").code} · ${t.thaiBaht}`}
      </button>
      <p className="mx-0.5 mt-1.5 text-meta text-ink-soft">{t.defaultCurrencyHint}</p>
    </Sheet>
  );
}
