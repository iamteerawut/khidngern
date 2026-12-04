"use client";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCalendarDay, faRotate } from "@fortawesome/free-solid-svg-icons";
import { useMemo, useState } from "react";
import { CURRENCIES, getCurrency } from "@/lib/constants";
import { toDateInput } from "@/lib/dates";
import { baht } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { loadTripRates, normalizeRates, rateImpact, seedRates } from "@/lib/rates";
import { formatRange } from "@/lib/trip-dates";
import { useToast } from "@/lib/toast";
import type { Trip, TripDetails } from "@/lib/types";
import { button, chip, cx, fieldLabel, textInput, textInputBase } from "@/lib/ui";
import { ConfirmSheet } from "./ConfirmSheet";
import { DatePickerSheet } from "./DatePickerSheet";
import { Sheet } from "./Sheet";

interface Props {
  title: string;
  submitLabel: string;
  initial: TripDetails;
  /** When editing an existing trip, used for rate-change impact. */
  trip?: Trip;
  onSubmit: (details: TripDetails) => void;
  onClose: () => void;
}

const foreignCodes = (rates: Record<string, number> | undefined) =>
  Object.keys(rates ?? {}).filter((c) => c !== "THB");

const fillDraft = (codes: string[], pool: Record<string, number>, prev: Record<string, string> = {}) => {
  const next = { ...prev };
  for (const code of codes) {
    if (!(parseFloat(next[code] ?? "") > 0)) next[code] = String(pool[code] ?? seedRates()[code] ?? "");
  }
  return next;
};

/** The name, dates, currencies on this trip, and their shared exchange rates. */
export function TripDetailsSheet({ title, submitLabel, initial, trip, onSubmit, onClose }: Props) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const creating = !trip;

  const initialSelected = useMemo(() => {
    const fromRates = foreignCodes(initial.rates);
    if (fromRates.length) return fromRates;
    if (initial.currency && initial.currency !== "THB") return [initial.currency];
    return [];
  }, [initial.rates, initial.currency]);

  const [name, setName] = useState(initial.name);
  const [startDate, setStartDate] = useState(initial.startDate);
  const [endDate, setEndDate] = useState(initial.endDate);
  const [selected, setSelected] = useState<string[]>(initialSelected);
  const [currency, setCurrency] = useState<string | undefined>(() => {
    if (initial.currency && (initial.currency === "THB" || initialSelected.includes(initial.currency))) {
      return initial.currency === "THB" ? undefined : initial.currency;
    }
    return initialSelected[0];
  });
  // Create starts with THB only so tapping a currency triggers a market fetch for it.
  const [ratePool, setRatePool] = useState<Record<string, number>>(() =>
    normalizeRates(initial.rates ?? { THB: 1 }),
  );
  const [draftRates, setDraftRates] = useState<Record<string, string>>(() =>
    fillDraft(initialSelected, normalizeRates(initial.rates ?? seedRates())),
  );
  const [ratesFetchedAt, setRatesFetchedAt] = useState(initial.ratesFetchedAt);
  const [ratesSource, setRatesSource] = useState<"market" | "fallback" | "trip">(initial.rates ? "trip" : "fallback");
  const [ratesLoading, setRatesLoading] = useState(false);
  const [picking, setPicking] = useState<"start" | "end" | null>(null);
  const [confirmingRates, setConfirmingRates] = useState(false);
  const [today] = useState(() => toDateInput(Date.now()));

  const usedCurrencies = useMemo(() => {
    const used = new Set<string>();
    for (const e of trip?.expenses ?? []) {
      if (e.currency !== "THB") used.add(e.currency);
    }
    return used;
  }, [trip]);

  const fetchRates = (codes: string[], overwrite = false) => {
    if (codes.length === 0) return;
    setRatesLoading(true);
    void loadTripRates(codes).then((loaded) => {
      setRatePool((prev) => normalizeRates({ ...prev, ...loaded.rates }));
      setDraftRates((draft) => {
        if (overwrite) {
          const next = { ...draft };
          for (const code of codes) next[code] = String(loaded.rates[code] ?? draft[code] ?? "");
          return next;
        }
        return fillDraft(codes, loaded.rates, draft);
      });
      setRatesFetchedAt(loaded.fetchedAt);
      setRatesSource(loaded.source);
      setRatesLoading(false);
      if (overwrite) toast(loaded.source === "market" ? t.ratesUpdatedMarket : t.ratesUpdatedFallback);
    });
  };

  const toggleCurrency = (code: string) => {
    if (code === "THB") return;
    if (selected.includes(code)) {
      if (usedCurrencies.has(code)) return toast(t.cannotRemoveCurrency);
      const next = selected.filter((c) => c !== code);
      setSelected(next);
      if (currency === code) setCurrency(next[0]);
      return;
    }
    setSelected([...selected, code]);
    // Latest pick becomes the default for new expenses — no separate “default” row.
    setCurrency(code);
    if (ratePool[code] > 0) setDraftRates((prev) => fillDraft([code], ratePool, prev));
    else fetchRates([code]);
  };

  const parsedRates = (): Record<string, number> | null => {
    const next: Record<string, number> = { THB: 1 };
    for (const code of selected) {
      const n = parseFloat(draftRates[code] ?? "");
      if (!(n > 0)) return null;
      next[code] = n;
    }
    return next;
  };

  const detailsFromForm = (): TripDetails | null => {
    if (selected.length > 0) {
      const nextRates = parsedRates();
      if (!nextRates) {
        toast(t.invalidRate);
        return null;
      }
      const defaultCurrency = currency && selected.includes(currency) ? currency : selected[0];
      return {
        name: name.trim(),
        startDate,
        endDate: startDate ? endDate : undefined,
        currency: defaultCurrency,
        rates: nextRates,
        ratesFetchedAt,
      };
    }
    return {
      name: name.trim(),
      startDate,
      endDate: startDate ? endDate : undefined,
      currency: undefined,
      rates: { THB: 1 },
      ratesFetchedAt,
    };
  };

  const badRange = !!startDate && !!endDate && endDate < startDate;
  const datesMissing = creating && (!startDate || !endDate);
  const canSave = name.trim() !== "" && !badRange && !datesMissing && !ratesLoading;

  const save = () => {
    const details = detailsFromForm();
    if (!details || !canSave) return;
    if (trip) {
      const impact = rateImpact(trip, details.rates ?? {});
      if (impact.changed.length > 0 && impact.expenseCount > 0) {
        setConfirmingRates(true);
        return;
      }
    }
    onSubmit(details);
  };

  const confirmSave = () => {
    const details = detailsFromForm();
    if (!details) return;
    setConfirmingRates(false);
    onSubmit(details);
  };

  if (picking === "start" || picking === "end") {
    // Keep one picker mounted when moving start → end so the sheet doesn't slide up twice.
    const value =
      picking === "start"
        ? (startDate ?? today)
        : (endDate ?? startDate ?? today);
    return (
      <DatePickerSheet
        title={picking === "start" ? t.startDate : t.endDate}
        resetKey={picking}
        value={value}
        onPick={(d) => {
          if (picking === "start") {
            setStartDate(d);
            if (creating) setPicking("end");
            else setPicking(null);
            return;
          }
          setEndDate(d);
          setPicking(null);
        }}
        onClose={() => setPicking(null)}
      />
    );
  }

  const impact = trip ? rateImpact(trip, parsedRates() ?? trip.rates ?? {}) : null;
  const confirmMessage = impact
    ? [
        t.confirmRateChange(impact.expenseCount, baht(impact.totalBefore), baht(impact.totalAfter)),
        impact.hasPayments ? t.confirmRateChangePayments : null,
      ].filter(Boolean).join(" ")
    : "";

  if (confirmingRates) {
    return (
      <ConfirmSheet
        title={t.ratesTitle}
        message={confirmMessage}
        confirmLabel={t.applyRates}
        onClose={() => setConfirmingRates(false)}
        onConfirm={confirmSave}
      />
    );
  }

  const dateButton = (which: "start" | "end", value: string | undefined, label: string) => (
    <div className="flex-1">
      <div className={fieldLabel}>{label}</div>
      <div className="flex items-stretch gap-1.5">
        <button className={cx(textInputBase, "flex min-w-0 flex-1 items-center gap-2 px-3 text-left", value ? "font-medium" : "text-ink-soft")} onClick={() => setPicking(which)}>
          <FontAwesomeIcon icon={faCalendarDay} className="text-ink-soft" />
          <span className="truncate">{value ? formatRange(value, undefined, locale === "th" ? "th-TH" : "en-GB") : t.chooseDate}</span>
        </button>
        {!creating && value && (which === "end" || !endDate) && (
          <button className="min-h-11 px-2 text-sm font-semibold text-jade-deep" onClick={() => (which === "start" ? setStartDate(undefined) : setEndDate(undefined))}>{t.clear}</button>
        )}
      </div>
    </div>
  );

  const ratesStatus =
    selected.length === 0 ? t.currenciesNoneYet
    : ratesLoading ? t.ratesLoading
    : ratesSource === "market" && ratesFetchedAt ? t.ratesFromMarket(new Date(ratesFetchedAt).toLocaleString(locale === "th" ? "th-TH" : "en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }))
    : ratesSource === "fallback" ? t.ratesFromFallback
    : t.ratesFromTrip;

  return (
    <Sheet title={title} onClose={onClose} footer={<button className={button("primary", { block: true })} disabled={!canSave} onClick={save}>{submitLabel}</button>}>
      <label className={fieldLabel} htmlFor="trip-name">{t.tripName}</label>
      <input id="trip-name" className={textInput} autoFocus={!initial.name} placeholder={t.tripNamePlaceholder} value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && canSave && save()} />

      <div className="flex gap-3">
        {dateButton("start", startDate, t.startDate)}
        {(creating || startDate) && dateButton("end", endDate, t.endDate)}
      </div>
      {badRange && <p className="mx-0.5 mt-2 text-sm text-signal" role="alert">{t.endBeforeStart}</p>}
      {creating && datesMissing && !badRange && (
        <p className="mx-0.5 mt-2 text-meta text-ink-soft">{t.datesRequired}</p>
      )}

      <div className={fieldLabel}>{t.currenciesTitle}</div>
      <p className="mx-0.5 mb-2 text-meta text-ink-soft">{t.currenciesHint}</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label={t.currenciesTitle}>
        {CURRENCIES.map((c) => {
          const on = c.code === "THB" || selected.includes(c.code);
          return (
            <button
              key={c.code}
              type="button"
              className={cx(chip(on, "text"), "gap-1.5")}
              aria-pressed={on}
              disabled={c.code === "THB"}
              onClick={() => toggleCurrency(c.code)}
            >
              <b>{c.code}</b> {c.sym}
            </button>
          );
        })}
      </div>

      {selected.length > 0 && (
        <>
          <div className={cx(fieldLabel, "!items-start gap-2")}>
            <span className="min-w-0 flex-1">
              <span className="block">{t.ratesTitle}</span>
              <span className="mt-0.5 block text-meta font-normal text-ink-soft">{ratesStatus}</span>
            </span>
            <button type="button" className="shrink-0 self-center font-semibold text-jade-deep disabled:opacity-50" disabled={ratesLoading} onClick={() => fetchRates(selected, true)}>
              <FontAwesomeIcon icon={faRotate} className={cx("mr-1.5", ratesLoading && "animate-spin")} />{t.refreshRates}
            </button>
          </div>
          <p className="mx-0.5 mb-2 text-meta text-ink-soft">{t.ratesHint}</p>
          <div className="space-y-2">
            {selected.map((code) => {
              const c = getCurrency(code);
              return (
                <label key={code} className="flex items-center gap-3 rounded-[14px] border border-line bg-white px-3.5 py-2">
                  <span className="w-14 shrink-0 font-semibold">{c.code}</span>
                  <span className="text-ink-soft">{c.sym}</span>
                  <input
                    className="min-w-0 flex-1 bg-transparent text-right text-base outline-none"
                    inputMode="decimal"
                    aria-label={t.rateLabelFor(code)}
                    value={draftRates[code] ?? ""}
                    disabled={ratesLoading}
                    onChange={(e) => setDraftRates((prev) => ({ ...prev, [code]: e.target.value }))}
                  />
                  <span className="shrink-0 text-meta text-ink-soft">THB</span>
                </label>
              );
            })}
          </div>
        </>
      )}
    </Sheet>
  );
}
