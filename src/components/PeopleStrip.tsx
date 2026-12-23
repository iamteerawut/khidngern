"use client";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faChevronRight } from "@fortawesome/free-solid-svg-icons";
import { useI18n } from "@/lib/i18n";
import type { Member } from "@/lib/types";
import { Avatar } from "./Avatar";

const SHOWN = 5;

/** One slim row: stacked avatars and the count, opening the People sheet. Hidden until someone is on the trip. */
export function PeopleStrip({ members, meId, onOpen }: { members: Member[]; meId: string | null; onOpen: () => void }) {
  const { t } = useI18n();
  if (members.length === 0) return null;
  const shown = members.slice(0, SHOWN);
  const you = members.find((m) => m.id === meId);

  return (
    <button type="button" className="mt-3 flex min-h-12 w-full items-center gap-3 border-t border-line pt-3 text-left" onClick={onOpen} aria-label={`${t.people}: ${t.memberCount(members.length)}`}>
      <span className="flex shrink-0 pr-1" aria-hidden>
        {shown.map((m, i) => (
          <span key={m.id} className={i === 0 ? "relative" : "relative -ml-2"} style={{ zIndex: shown.length - i }}>
            <Avatar member={m} />
          </span>
        ))}
      </span>
      <span className="min-w-0 flex-1 truncate text-sm font-medium">
        {t.memberCount(members.length)}
        {you && <span className="text-ink-soft"> · {t.you}: {you.name}</span>}
      </span>
      <FontAwesomeIcon icon={faChevronRight} className="text-xs text-ink-soft" />
    </button>
  );
}
