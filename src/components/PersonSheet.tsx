"use client";

import { baht, fmt } from "@/lib/format";
import { expenseName, useI18n } from "@/lib/i18n";
import { expenseShares } from "@/lib/split";
import type { Member, Trip } from "@/lib/types";
import { emptyMsg, rows } from "@/lib/ui";
import { Avatar } from "./Avatar";
import { ListRow } from "./ListRow";
import { Sheet } from "./Sheet";

/** The expenses one person shares in, with their part of each. */
export function PersonSheet({ trip, member, onClose }: { trip: Trip; member: Member; onClose: () => void }) {
  const { t } = useI18n();
  const mine = trip.expenses.filter((e) => e.split.includes(member.id)).sort((a, b) => b.ts - a.ts);
  return (
    <Sheet title={<span className="inline-flex items-center gap-2.5"><Avatar member={member} />{member.name}</span>} onClose={onClose}>
      {mine.length === 0 && <div className={emptyMsg}>{t.noPersonItems}</div>}
      <div className={rows}>
        {mine.map((e) => {
          const part = expenseShares(e)[member.id] ?? 0;
          return (
            <ListRow
              key={e.id}
              title={expenseName(e, t)}
              sub={e.splitMode ? t.splitCustom : t.itemShare(e.split.length)}
              amount={baht(part)}
              amountSub={e.currency !== "THB" ? t.fromAmount(fmt((e.amount * part) / e.thb), e.currency, e.rate) : undefined}
            />
          );
        })}
      </div>
    </Sheet>
  );
}
