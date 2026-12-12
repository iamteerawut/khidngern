import type { ReactNode } from "react";
import { cx, ellipsis, row } from "@/lib/ui";

interface Props {
  lead?: ReactNode;
  title: string;
  sub?: string;
  amount: string;
  amountSub?: string;
  /** Green amount, for money coming in. */
  positive?: boolean;
  /** Briefly highlight the row (a just-saved item). */
  flash?: boolean;
  onClick?: () => void;
  /** Extra control at the end of a non-clickable row, e.g. a delete button. */
  trailing?: ReactNode;
  /** Marks the row so a list can scroll back to it. */
  expenseId?: string;
}

/** One line of a grouped list: optional icon, title and detail on the left, amount on the right. */
export function ListRow({ lead, title, sub, amount, amountSub, positive, flash, onClick, trailing, expenseId }: Props) {
  const className = cx(row, flash && "animate-flash");
  const body = (
    <>
      {lead}
      <span className="flex min-w-0 flex-1 flex-col">
        <b className={`${ellipsis} font-semibold`}>{title}</b>
        {sub && <small className="text-meta text-ink-soft">{sub}</small>}
      </span>
      <span className="flex shrink-0 flex-col text-right">
        <b className={cx("font-semibold", positive && "text-jade-deep")}>{amount}</b>
        {amountSub && <small className="text-meta text-ink-soft">{amountSub}</small>}
      </span>
    </>
  );
  return onClick ? <button className={className} data-expense-id={expenseId} onClick={onClick}>{body}</button> : <div className={className} data-expense-id={expenseId}>{body}{trailing}</div>;
}
