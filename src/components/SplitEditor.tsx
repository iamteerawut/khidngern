"use client";

import { getCurrency } from "@/lib/constants";
import { baht, fmt } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { expenseShares, splitStatus, weightNumbers, type SplitChoice } from "@/lib/split";
import type { Member } from "@/lib/types";
import { cx } from "@/lib/ui";
import { Avatar } from "./Avatar";
import { Segmented } from "./Segmented";

interface Props {
  /** The people in the split. */
  members: Member[];
  choice: SplitChoice;
  onChoice: (c: SplitChoice) => void;
  weights: Record<string, string>;
  onWeight: (id: string, value: string) => void;
  currency: string;
  /** The expense in its own currency, and in baht. */
  amount: number;
  thb: number;
}

/** Equal, or a custom split by shares, percent or amount, with each person's part shown live. */
export function SplitEditor({ members, choice, onChoice, weights, onWeight, currency, amount, thb }: Props) {
  const { t } = useI18n();
  const ids = members.map((m) => m.id);
  const options = [
    { id: "equal" as const, label: t.splitEqual },
    { id: "shares" as const, label: t.splitShares },
    { id: "percent" as const, label: t.splitPercent },
    { id: "amount" as const, label: t.splitAmount },
  ];

  const custom = choice !== "equal";
  const nums = weightNumbers(weights, ids);
  const parts = custom ? expenseShares({ thb, split: ids, splitMode: choice, weights: nums }) : {};
  const status = custom ? splitStatus(choice, nums, ids, amount) : null;
  const unit = choice === "percent" ? "%" : choice === "amount" ? getCurrency(currency).sym : t.splitParts;

  const statusText = (() => {
    if (!status) return "";
    if (choice === "shares") return status.ok ? t.splitPartsTotal(fmt(status.total).replace(/\.00$/, "")) : t.splitNeedShare;
    const diff = (status.target ?? 0) - status.total;
    const show = (n: number) => (choice === "percent" ? `${fmt(Math.abs(n)).replace(/\.00$/, "")}%` : `${getCurrency(currency).sym}${fmt(Math.abs(n))}`);
    return status.ok ? t.splitDone : diff > 0 ? t.splitLeft(show(diff)) : t.splitOver(show(diff));
  })();

  return (
    <div className="mt-3">
      <Segmented options={options} value={choice} onChange={onChoice} label={t.splitHow} fill />
      {custom && (
        <div className="mt-2.5 rounded-2xl border border-line bg-white">
          {members.map((m) => (
            <div className="flex items-center gap-2 border-b border-line px-3 py-1.5 last:border-b-0" key={m.id}>
              <Avatar member={m} />
              <span className="min-w-0 flex-1 truncate font-medium">{m.name}</span>
              <span className="flex shrink-0 items-center rounded-xl border-[1.5px] border-line bg-mist focus-within:border-jade">
                <input
                  className="h-11 w-14 bg-transparent pl-2 text-right text-base outline-none"
                  inputMode="decimal"
                  aria-label={`${m.name} (${unit})`}
                  value={weights[m.id] ?? ""}
                  onChange={(e) => onWeight(m.id, e.target.value)}
                />
                <span className="min-w-8 px-1.5 text-center text-meta text-ink-soft">{unit}</span>
              </span>
              <span className="w-[4.75rem] shrink-0 text-right text-meta text-ink-soft">{baht(parts[m.id] ?? 0)}</span>
            </div>
          ))}
          <div className={cx("px-3 py-2 text-sm font-medium", status?.ok ? "text-jade-deep" : "text-signal")} role="status">{statusText}</div>
        </div>
      )}
    </div>
  );
}
