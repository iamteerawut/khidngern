"use client";

import { useI18n } from "@/lib/i18n";
import type { Member } from "@/lib/types";
import { card, textLink } from "@/lib/ui";
import { MemberChip } from "./MemberChip";

/** One-time prompt: pick which person you are, so the app can say "You owe …" and default the payer. */
export function WhoAmI({ members, onPick, onSkip }: { members: Member[]; onPick: (id: string) => void; onSkip: () => void }) {
  const { t } = useI18n();
  return (
    <section className={`${card} !mb-3 border-jade/40`} aria-label={t.whichAreYou}>
      <div className="font-bold">{t.whichAreYou}</div>
      <p className="mb-2.5 text-meta text-ink-soft">{t.whichAreYouHint}</p>
      <div className="flex flex-wrap gap-2">
        {members.map((m) => (
          <MemberChip key={m.id} member={m} onClick={() => onPick(m.id)} />
        ))}
      </div>
      <div className="mt-3 flex justify-end"><button className={textLink} onClick={onSkip}>{t.notNow}</button></div>
    </section>
  );
}
