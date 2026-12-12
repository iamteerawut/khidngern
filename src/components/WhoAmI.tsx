"use client";

import { useI18n } from "@/lib/i18n";
import type { Member } from "@/lib/types";
import { button } from "@/lib/ui";
import { MemberChip } from "./MemberChip";
import { Sheet } from "./Sheet";

/** One-time prompt: pick which person you are, so the app can say "You owe …" and default the payer. */
export function WhoAmI({ members, onPick, onSkip }: { members: Member[]; onPick: (id: string) => void; onSkip: () => void }) {
  const { t } = useI18n();
  return (
    <Sheet title={t.whichAreYou} onClose={onSkip}>
      <p className="mb-3 text-sm text-ink-soft">{t.whichAreYouHint}</p>
      <div className="flex flex-wrap gap-2">
        {members.map((m) => (
          <MemberChip key={m.id} member={m} onClick={() => onPick(m.id)} />
        ))}
      </div>
      <button type="button" className={`${button("white", { block: true })} mt-4`} onClick={onSkip}>{t.notNow}</button>
    </Sheet>
  );
}
