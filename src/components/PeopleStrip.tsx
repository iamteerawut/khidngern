"use client";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faChevronRight } from "@fortawesome/free-solid-svg-icons";
import { useI18n } from "@/lib/i18n";
import type { Member } from "@/lib/types";
import { card } from "@/lib/ui";
import { Avatar } from "./Avatar";

const SHOWN = 5;

/** One row: stacked avatars, the count, and Edit/View. Hidden until someone is on the trip. */
export function PeopleStrip({ members, meId, canEdit, onOpen }: { members: Member[]; meId: string | null; canEdit: boolean; onOpen: () => void }) {
  const { t } = useI18n();
  if (members.length === 0) return null;
  const shown = members.slice(0, SHOWN);
  const you = members.find((m) => m.id === meId);

  return (
    <button type="button" className={`${card} flex items-center gap-3 text-left`} onClick={onOpen}>
      <span className="flex shrink-0 pr-1" aria-hidden>
        {shown.map((m, i) => (
          <span key={m.id} className={i === 0 ? "relative" : "relative -ml-2"} style={{ zIndex: shown.length - i }}>
            <Avatar member={m} />
          </span>
        ))}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{t.people}</span>
        <small className="text-meta text-ink-soft">
          {t.memberCount(members.length)}
          {you ? ` · ${t.you}: ${you.name}` : ""}
        </small>
      </span>
      <span className="flex shrink-0 items-center gap-1 text-sm font-semibold text-jade-deep">
        {canEdit ? t.tapToEdit : t.tapToView}
        <FontAwesomeIcon icon={faChevronRight} className="text-xs" />
      </span>
    </button>
  );
}
