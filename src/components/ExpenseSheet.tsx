"use client";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCalendarDay, faTrashCan, faWallet } from "@fortawesome/free-solid-svg-icons";
import { useState } from "react";
import { CATEGORIES } from "@/lib/constants";
import { dayLabel, fromDateInput, toDateInput } from "@/lib/dates";
import { findDuplicate } from "@/lib/duplicates";
import { newExpenseDefaults, recentNotes } from "@/lib/expense-defaults";
import { buildExpense } from "@/lib/expense-form";
import { baht } from "@/lib/format";
import { expenseName, useI18n } from "@/lib/i18n";
import { splitStatus, startingWeights, toggleSharer, weightNumbers, type SplitChoice } from "@/lib/split";
import { createStore } from "@/lib/storage/persistent";
import type { ToastAction } from "@/lib/toast";
import { FUND, type CategoryId, type Expense, type PayMethod, type PayerId, type Trip } from "@/lib/types";
import { button, chip, cx, fieldLabel, fieldLabelAction, scrollRow, textInput, textInputBase } from "@/lib/ui";
import { AmountPad } from "./AmountPad";
import { CategoryIcon } from "./CategoryIcon";
import { CurrencyPicker } from "./CurrencyPicker";
import { DatePickerSheet } from "./DatePickerSheet";
import { ExpenseExtras } from "./ExpenseExtras";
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
  toast: (msg: string, action?: ToastAction) => void;
  /** This device's owner: the default payer when nothing else suggests one. */
  meId?: string | null;
}

const addAnotherPref = createStore("khidngern.addAnother", false);

export function ExpenseSheet({ trip, editing, onSave, onDelete, onClose, toast, meId }: Props) {
  const { t, locale } = useI18n();
  const [start] = useState(() => editing ?? newExpenseDefaults(trip, meId));
  const [amount, setAmount] = useState(editing ? String(editing.amount) : "");
  const [currency, setCurrency] = useState(start.currency);
  const [rate, setRate] = useState(start.rate);
  const [category, setCategory] = useState<CategoryId>(editing?.category ?? "food");
  const [name, setName] = useState(editing && expenseName(editing, t) !== t.categories[editing.category] ? editing.name : "");
  const [payer, setPayer] = useState<PayerId>(start.payer);
  const [split, setSplit] = useState<string[]>(start.split);
  const [choice, setChoice] = useState<SplitChoice>(editing?.splitMode ?? "equal");
  const [typed, setTyped] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(editing?.weights ?? {}).map(([id, w]) => [id, String(w)])));
  const [touched, setTouched] = useState(!!editing?.splitMode); // until edited by hand, an amounts split follows the total
  const [date, setDate] = useState(() => toDateInput(editing?.ts ?? Date.now()));
  const [another, setAnother] = useState(() => !editing && addAnotherPref.get());
  const [savedCount, setSavedCount] = useState(0);
  const [method, setMethod] = useState<PayMethod | undefined>(editing?.method);
  const [place, setPlace] = useState(editing?.place ?? "");
  const [paid, setPaid] = useState(!!editing?.paidAt);
  const [picking, setPicking] = useState<"currency" | "date" | null>(null);

  if (picking === "date") return <DatePickerSheet value={date} onPick={(d) => { setDate(d); setPicking(null); }} onClose={() => setPicking(null)} />;
  if (picking === "currency") {
    return <CurrencyPicker code={currency} rate={rate} toast={toast} onCancel={() => setPicking(null)} onApply={(c, r) => { setCurrency(c); setRate(r); setPicking(null); }} />;
  }

  const value = parseFloat(amount) || 0;
  const thb = value * rate;
  const everyone = trip.members.map((m) => m.id);
  const sharers = everyone.filter((id) => split.includes(id));
  const weights = choice === "amount" && !touched ? startingWeights("amount", sharers, value) : typed;
  const splitOk = choice === "equal" || splitStatus(choice, weightNumbers(weights, sharers), sharers, value).ok;
  const canSave = thb > 0 && split.length > 0 && !!date && splitOk;
  // The same bill logged twice: say so, and let "Add anyway" be the deliberate choice.
  const dup = editing ? undefined : findDuplicate(trip.expenses, { thb, ts: fromDateInput(date) });
  const dateLabel = dayLabel(fromDateInput(date), locale, t);
  const notePlaceholder = t.notePlaceholder(t.categories[category]);
  const recent = recentNotes(trip.expenses, category, new Set(CATEGORIES.map((k) => t.categories[k.id])));

  const toggle = (id: string) => {
    const next = toggleSharer(split, typed, choice, id);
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
    const fields = { amount: value, currency, rate, category, name, payer, sharers, choice, weights, date, method, place, paidAt: paid ? (editing?.paidAt ?? Date.now()) : undefined };
    onSave(buildExpense(fields, editing, () => crypto.randomUUID()), { another: keepOpen });
    if (keepOpen) {
      // Ready for the next one: amount, note and place start over, everything else carries on.
      setAmount("");
      setName("");
      setPlace("");
      setSavedCount((n) => n + 1);
    }
  };

  return (
    <Sheet
      wide
      topSignal={savedCount}
      title={editing ? t.editExpenseTitle : t.addExpenseTitle}
      onClose={onClose}
      footer={
        <>
          {dup && (
            <p className="mb-2 rounded-xl bg-sun-soft px-3 py-2 text-sm text-[#7a4d06]" role="alert">
              {t.duplicateWarning(expenseName(dup, t), baht(dup.thb))}
            </p>
          )}
          <button className={button("primary", { block: true })} disabled={!canSave} onClick={save}>
            {dup ? t.addAnyway : thb > 0 ? t.saveExpenseAmount(baht(thb)) : t.saveExpense}
          </button>
        </>
      }
    >
      {/* One column on phones; amount and keypad beside the form on tablets and landscape phones. */}
      <div className="md:grid md:grid-cols-[minmax(0,320px)_minmax(0,1fr)] md:gap-6">
        <AmountPad amount={amount} onAmount={setAmount} currency={currency} rate={rate} thb={thb} onPickCurrency={() => setPicking("currency")} />

        <div>
          <div className={cx(scrollRow, "mb-3")} role="group">
            {CATEGORIES.map((k) => (
              <button key={k.id} className={cx(chip(category === k.id, "text"), "gap-2")} aria-pressed={category === k.id} onClick={() => setCategory(k.id)}>
                <CategoryIcon category={k} /> {t.categories[k.id]}
              </button>
            ))}
          </div>
          <div className="mb-1 mt-3 flex items-stretch gap-2">
            <input className={textInput} aria-label={notePlaceholder} placeholder={notePlaceholder} value={name} onChange={(e) => setName(e.target.value)} />
            <button className={cx(textInputBase, "flex shrink-0 items-center gap-2 px-3.5 font-medium")} aria-label={`${t.date}: ${dateLabel}`} onClick={() => setPicking("date")}>
              <FontAwesomeIcon icon={faCalendarDay} className="text-ink-soft" />{dateLabel}
            </button>
          </div>
          {!name.trim() && recent.length > 0 && (
            <div className={cx(scrollRow, "-mb-0.5 mt-1")} role="group" aria-label={t.recentNotes}>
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

          <div className={fieldLabel}>{t.whoPaid}</div>
          <div className="flex flex-wrap gap-2">
            <button className={cx(chip(payer === FUND, "text"), "gap-2")} aria-pressed={payer === FUND} onClick={() => setPayer(FUND)}>
              <FontAwesomeIcon icon={faWallet} className="text-ink-soft" /> {t.fund}
            </button>
            {trip.members.map((m) => <MemberChip key={m.id} member={m} on={payer === m.id} onClick={() => setPayer(m.id)} />)}
          </div>

          <div className={fieldLabelAction}>
            <span>{t.splitWith}</span>
            <button className="-mx-1 self-stretch px-1 font-semibold text-jade-deep" onClick={() => setSplit(split.length === everyone.length ? [] : everyone)}>
              {split.length === everyone.length ? t.clearAll : t.selectAll}
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {trip.members.map((m) => (
              <MemberChip key={m.id} member={m} on={split.includes(m.id)} onClick={() => toggle(m.id)} />
            ))}
          </div>
          {sharers.length > 0 && (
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
          {choice === "equal" && split.length > 0 && thb > 0 && <div className="mb-1 mt-2.5 text-center text-sm text-ink-soft">{t.perHead(baht(thb / split.length), split.length)}</div>}

          <ExpenseExtras method={method} onMethod={setMethod} place={place} onPlace={setPlace} />

          {editing && (
            <div className="mb-3 rounded-2xl bg-mist px-3.5 py-2">
              <Switch checked={paid} onChange={setPaid}>{t.expensePaid}</Switch>
              <p className="-mt-1 px-1 text-xs text-ink-soft">{t.expensePaidHint}</p>
            </div>
          )}

          {!editing && <Switch checked={another} onChange={(v) => { setAnother(v); addAnotherPref.set(v); }}>{t.addAnother}</Switch>}
          {editing && (
            <button className={button("danger", { block: true })} onClick={() => onDelete(editing)}>
              <FontAwesomeIcon icon={faTrashCan} /> {t.deleteExpense}
            </button>
          )}
        </div>
      </div>
    </Sheet>
  );
}
