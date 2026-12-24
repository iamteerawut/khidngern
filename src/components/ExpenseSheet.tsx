"use client";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faChevronRight, faTrashCan, faWallet } from "@fortawesome/free-solid-svg-icons";
import { useState } from "react";
import { CATEGORIES } from "@/lib/constants";
import { dayLabel, fromDateInput, toDateInput } from "@/lib/dates";
import { findDuplicate } from "@/lib/duplicates";
import { newExpenseDefaults, recentNotes } from "@/lib/expense-defaults";
import { buildExpense } from "@/lib/expense-form";
import { baht } from "@/lib/format";
import { expenseName, useI18n } from "@/lib/i18n";
import { tripCurrencyOptions, tripRate } from "@/lib/rates";
import { selectAllSharers, splitStatus, splitWho, startingWeights, toggleSharer, weightNumbers, type SplitChoice } from "@/lib/split";
import { tripUsesFund } from "@/lib/trip-ops";
import { createStore } from "@/lib/storage/persistent";
import { FUND, type CategoryId, type Expense, type PayerId, type Trip } from "@/lib/types";
import { button, chip, cx, disclosureIcon, disclosureRow, fieldLabel, scrollRow, textInput, textInputBase } from "@/lib/ui";
import { AmountKeys, AmountPad } from "./AmountPad";
import { CategoryIcon } from "./CategoryIcon";
import { ConfirmSheet } from "./ConfirmSheet";
import { DateField } from "./DatePicker";
import { MemberChip } from "./MemberChip";
import { Sheet } from "./Sheet";
import { SplitEditor } from "./SplitEditor";
import { Switch } from "./Switch";

interface Props {
  trip: Trip;
  editing: Expense | null;
  /** `another`: stay open for the next one. */
  onSave: (e: Expense, opts: { another: boolean }) => void;
  onDelete: (e: Expense) => void;
  onClose: () => void;
  /** This device's owner: the default payer when nothing else suggests one. */
  meId?: string | null;
}

const disclosureSection = "group scroll-mt-10 border-t border-line [@media(min-height:680px)]:scroll-mt-48";
const memberRow = "flex flex-wrap gap-2 [&>button]:max-w-full [&>button]:[overflow-wrap:anywhere]";
const addAnotherPref = createStore("khidngern.addAnother", false);

export function ExpenseSheet({ trip, editing, onSave, onDelete, onClose, meId }: Props) {
  const { t, locale } = useI18n();
  const [start] = useState(() => editing ?? newExpenseDefaults(trip, meId));
  const [amount, setAmount] = useState(editing ? String(editing.amount) : "");
  const [currency, setCurrency] = useState(start.currency);
  const [category, setCategory] = useState<CategoryId>(editing?.category ?? "other");
  const [name, setName] = useState(editing && expenseName(editing, t) !== t.categories[editing.category] ? editing.name : "");
  const [payer, setPayer] = useState<PayerId>(start.payer);
  const [split, setSplit] = useState<string[]>(start.split);
  const [choice, setChoice] = useState<SplitChoice>(editing?.splitMode ?? "equal");
  const [typed, setTyped] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(editing?.weights ?? {}).map(([id, w]) => [id, String(w)])));
  const [touched, setTouched] = useState(!!editing?.splitMode); // until edited by hand, an amounts split follows the total
  const [date, setDate] = useState(() => toDateInput(editing?.ts ?? Date.now()));
  const [another, setAnother] = useState(() => !editing && addAnotherPref.get());
  const [paidBack, setPaidBack] = useState(!!editing?.paidBack);
  const [showSplit, setShowSplit] = useState(!!editing?.splitMode);
  const [splitOpen, setSplitOpen] = useState(!!editing?.splitMode);
  const [detailsOpen, setDetailsOpen] = useState(!!editing);
  const [moreOpen, setMoreOpen] = useState(!!editing?.paidBack);
  const [savedCount, setSavedCount] = useState(0);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const rate = tripRate(trip, currency);
  const currencies = tripCurrencyOptions(trip, currency);

  const value = parseFloat(amount) || 0;
  const thb = value * rate;
  const everyone = trip.members.map((m) => m.id);
  const sharers = everyone.filter((id) => split.includes(id));
  // One person takes the whole bill, so the how-to-split menu has nothing to decide.
  const onePerson = sharers.length < 2;
  const activeChoice: SplitChoice = onePerson ? "equal" : choice;
  const weights = activeChoice === "amount" && !touched ? startingWeights("amount", sharers, value) : typed;
  const splitOk = activeChoice === "equal" || splitStatus(activeChoice, weightNumbers(weights, sharers), sharers, value).ok;
  const canSave = thb > 0 && sharers.length > 0 && !!date && splitOk;
  // The same bill logged twice: say so, and let "Add anyway" be the deliberate choice.
  const dup = editing ? undefined : findDuplicate(trip.expenses, { thb, ts: fromDateInput(date) });
  const dateLabel = dayLabel(fromDateInput(date), locale, t);
  const recent = detailsOpen && !name.trim() ? recentNotes(trip.expenses, category, new Set(CATEGORIES.map((k) => t.categories[k.id]))) : [];

  const who = splitWho(trip.members.filter((m) => split.includes(m.id)).map((m) => m.name), everyone.length);
  const splitLine = who.kind === "everyone" ? t.splitAll : who.kind === "nobody" ? t.nobody : who.kind === "names" ? who.names : t.memberCount(who.count);
  const preview = !splitOk || !sharers.length ? t.checkSplit
    : activeChoice !== "equal" ? t.splitCustom
    : t.each(baht(thb / sharers.length));

  const reveal = (el: HTMLDetailsElement) => {
    if (el.open) el.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  const toggle = (id: string) => {
    const next = toggleSharer(split, typed, choice, id);
    setSplit(next.split);
    setTyped(next.typed);
  };
  const selectOrClearAll = () => {
    if (split.length === everyone.length) return setSplit([]);
    const next = selectAllSharers(everyone, typed, choice);
    setSplit(next.split);
    setTyped(next.typed);
  };
  const changeChoice = (next: SplitChoice) => {
    setChoice(next);
    setTouched(false);
    if (next !== "equal") setTyped(startingWeights(next, sharers, value));
  };

  const save = () => {
    if (!canSave) return;
    const keepOpen = another && !editing;
    const fields = { amount: value, currency, rate, category, name, payer, sharers, choice: activeChoice, weights, date, paidBack };
    onSave(buildExpense(fields, editing, () => crypto.randomUUID()), { another: keepOpen });
    if (keepOpen) {
      // Ready for the next one: amount and note start over, everything else carries on.
      setAmount("");
      setName("");
      setPaidBack(false);
      setSavedCount((n) => n + 1);
    }
  };

  if (confirmDelete && editing) {
    return (
      <ConfirmSheet
        danger
        title={t.deleteExpense}
        message={t.confirmDeleteExpense}
        confirmLabel={t.deleteExpense}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => onDelete(editing)}
      />
    );
  }

  return (
    <Sheet
      wide
      topSignal={savedCount}
      title={editing ? t.editExpenseTitle : t.addExpenseTitle}
      onClose={onClose}
      dock={<AmountKeys onAmount={setAmount} />}
      footer={
        <>
          {dup && (
            <p className="mb-2 rounded-xl bg-sun-soft px-3 py-2 text-sm text-sun-ink" role="alert">
              {t.duplicateWarning(expenseName(dup, t), baht(dup.thb))}
            </p>
          )}
          <button className={button("primary", { block: true })} disabled={!canSave} onClick={save}>
            {dup ? t.addAnyway : thb > 0 ? t.saveExpenseAmount(baht(thb)) : t.saveExpense}
          </button>
        </>
      }
    >
      <AmountPad
        amount={amount}
        onAmount={setAmount}
        currency={currency}
        rate={rate}
        thb={thb}
        currencies={currencies}
        onCurrency={setCurrency}
        preview={
          <div role="status" className={cx("sticky top-0 z-5 flex flex-wrap items-center justify-center gap-x-2 rounded-xl bg-jade-soft px-2 py-1.5 text-sm", splitOk && sharers.length ? "text-jade-deep" : "text-signal")}>
            <span>{t.memberCount(sharers.length)}</span>
            <strong className="text-base tabular-nums">{preview}</strong>
          </div>
        }
      >
        <div className={cx(fieldLabel, "!mb-1.5 !mt-1")}>{t.whoPaid}</div>
        <div className={memberRow}>
          {tripUsesFund(trip) && (
            <button className={cx(chip(payer === FUND, "text"), "gap-2")} aria-pressed={payer === FUND} onClick={() => setPayer(FUND)}>
              <FontAwesomeIcon icon={faWallet} className="text-ink-soft" /> {t.fund}
            </button>
          )}
          {trip.members.map((m) => <MemberChip key={m.id} member={m} on={payer === m.id} onClick={() => setPayer(m.id)} />)}
        </div>

        <details className={cx(disclosureSection, "mt-2")} open={splitOpen} onToggle={(e) => { if (!splitOpen) reveal(e.currentTarget); setSplitOpen(e.currentTarget.open); }}>
          <summary className={disclosureRow}>
            <span className="shrink-0">{t.splitWith}</span>
            <span className={cx("min-w-0 flex-1 text-right [overflow-wrap:anywhere] font-semibold", splitOk && sharers.length > 0 ? "text-ink" : "text-signal")}>{splitLine}</span>
            <FontAwesomeIcon icon={faChevronRight} className={disclosureIcon} />
          </summary>
          <div className={memberRow}>
            {trip.members.map((m) => (
              <MemberChip key={m.id} member={m} on={split.includes(m.id)} onClick={() => toggle(m.id)} />
            ))}
          </div>
          <div className="flex justify-between gap-3">
            <button type="button" className="min-h-11 text-sm font-semibold text-jade-deep" onClick={selectOrClearAll}>
              {split.length === everyone.length ? t.clearAll : t.selectAll}
            </button>
            {sharers.length > 1 && !showSplit && (
              <button type="button" className="min-h-11 text-sm font-semibold text-jade-deep" onClick={() => setShowSplit(true)}>{t.splitUneven}</button>
            )}
          </div>
          {sharers.length > 1 && showSplit && (
            <SplitEditor
              members={trip.members.filter((m) => split.includes(m.id))}
              choice={choice}
              onChoice={changeChoice}
              weights={weights}
              onWeight={(id, v) => { setTyped({ ...weights, [id]: v }); setTouched(true); }}
              currency={currency}
              amount={value}
              thb={thb}
            />
          )}
        </details>

        <details className={disclosureSection} open={detailsOpen} onToggle={(e) => { if (!detailsOpen) reveal(e.currentTarget); setDetailsOpen(e.currentTarget.open); }}>
          <summary className={disclosureRow}>
            <span className="shrink-0">{t.categoryAndNote}</span>
            <span className="min-w-0 flex-1 truncate text-right">{[category !== "other" && t.categories[category], name.trim()].filter(Boolean).join(" · ") || t.optional}</span>
            <FontAwesomeIcon icon={faChevronRight} className={disclosureIcon} />
          </summary>
          <div className={scrollRow} role="group" aria-label={t.filterByCategory}>
            {CATEGORIES.map((k) => (
              <button key={k.id} className={cx(chip(category === k.id, "text"), "gap-2")} aria-pressed={category === k.id} onClick={() => setCategory(k.id)}>
                <CategoryIcon category={k} /> {t.categories[k.id]}
              </button>
            ))}
          </div>
          <input className={textInput} aria-label={t.notePlaceholder} placeholder={t.notePlaceholder} value={name} onChange={(e) => setName(e.target.value)} />
          {recent.length > 0 && (
            <div className={cx(scrollRow, "mt-2")} role="group" aria-label={t.recentNotes}>
              {recent.map((e) => (
                <button
                  key={e.id}
                  className="inline-flex min-h-11 shrink-0 items-center rounded-full border border-line bg-white px-3.5 text-sm font-medium text-ink-soft"
                  onClick={() => { setName(e.name); setCategory(e.category); }}
                >
                  {e.name}
                </button>
              ))}
            </div>
          )}
        </details>

        <details className={disclosureSection} open={moreOpen} onToggle={(e) => { if (!moreOpen) reveal(e.currentTarget); setMoreOpen(e.currentTarget.open); }}>
          <summary className={disclosureRow}>
            <span className="flex-1">{t.moreOptions}</span>
            <span className="text-right">{paidBack && t.paidBackShort + " · "}{dateLabel}</span>
            <FontAwesomeIcon icon={faChevronRight} className={disclosureIcon} />
          </summary>
          <div className="mb-1 flex items-center justify-between gap-2">
            <span className="text-sm font-medium">{t.date}</span>
            <DateField
              value={date}
              onChange={setDate}
              display={dateLabel}
              aria-label={`${t.date}: ${dateLabel}`}
              className={cx(textInputBase, "flex shrink-0 items-center gap-2 px-3.5 font-medium", paidBack && "ring-2 ring-jade")}
            />
          </div>
          {paidBack && <p className="mb-1 text-meta text-ink-soft">{t.paidBackDate}</p>}
          <Switch checked={paidBack} onChange={setPaidBack} className="!mt-0">
            <span className="text-ink">{t.paidBack}</span>
          </Switch>
          {paidBack && <p className="mb-1 px-0.5 text-meta text-ink-soft">{t.paidBackHint}</p>}
          {!editing && <Switch checked={another} onChange={(v) => { setAnother(v); addAnotherPref.set(v); }} className="!mt-0">{t.addAnother}</Switch>}
        </details>
        {editing && (
          <button className={button("danger", { block: true })} onClick={() => setConfirmDelete(true)}>
            <FontAwesomeIcon icon={faTrashCan} /> {t.deleteExpense}
          </button>
        )}
      </AmountPad>
    </Sheet>
  );
}
