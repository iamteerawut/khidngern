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
}

const badge = "shrink-0 rounded-lg px-2 py-1 text-xs font-semibold";

/** One person's totals on a single row: name, paid and share, then what they get back or owe. */
export function PersonCard({ member, isMe, net, paid, share }: Props) {
  const { t } = useI18n();
  const ahead = net > 0.005;
  const behind = net < -0.005;
  return (
    <div className={cx(card, "!mb-1.5")}>
      <div className="flex items-start gap-2">
        <Avatar member={member} />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-start justify-between gap-x-2 gap-y-0.5">
            <span className={`${ellipsis} max-w-full text-sm font-semibold`}>
              {member.name}{isMe && <span className="ml-1.5 text-xs font-medium text-ink-soft">({t.you})</span>}
            </span>
            <span className={cx(badge, ahead ? "bg-jade-soft text-jade-deep" : behind ? "bg-signal-soft text-signal" : "bg-mist text-ink-soft")}>
              {ahead ? t.getsBack(baht(net)) : behind ? t.owesMore(baht(-net)) : t.even}
            </span>
          </span>
          <span className="mt-0.5 block text-xs text-ink-soft">{t.paidSoFar} {baht(paid)} · {t.theirShare} {baht(share)}</span>
        </span>
      </div>
    </div>
  );
}
