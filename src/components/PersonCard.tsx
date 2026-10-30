"use client";

import { baht } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { Member } from "@/lib/types";
import { card, cx, ellipsis } from "@/lib/ui";
import { Avatar } from "./Avatar";

interface Props {
  member: Member;
  isMe: boolean;
  /** Positive: gets money back. Negative: owes. */
  net: number;
  paid: number;
  share: number;
  onOpen: () => void;
}

const badge = "shrink-0 rounded-xl px-3 py-[7px] text-sm font-semibold";

/** One person's position: what they paid, their share, and whether they get back or owe. */
export function PersonCard({ member, isMe, net, paid, share, onOpen }: Props) {
  const { t } = useI18n();
  return (
    <button className={cx(card, "text-left")} onClick={onOpen}>
      <div className="mb-3.5 flex items-center gap-3">
        <Avatar member={member} large />
        <span className={`${ellipsis} min-w-0 flex-1 text-lg font-bold`}>
          {member.name}{isMe && <span className="ml-1.5 text-sm font-medium text-ink-soft">({t.you})</span>}
        </span>
        {net > 0.005 ? <span className={cx(badge, "bg-jade-soft text-jade-deep")}>{t.getsBack(baht(net))}</span>
          : net < -0.005 ? <span className={cx(badge, "bg-signal-soft text-signal")}>{t.owesMore(baht(-net))}</span>
          : <span className={cx(badge, "bg-mist text-ink-soft")}>{t.even}</span>}
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        {[[t.paidSoFar, paid], [t.theirShare, share]].map(([label, value]) => (
          <div className="rounded-xl bg-mist px-3 py-2.5" key={label as string}>
            <div className="text-meta text-ink-soft">{label}</div>
            <div className="text-lg font-bold">{baht(value as number)}</div>
          </div>
        ))}
      </div>
    </button>
  );
}
