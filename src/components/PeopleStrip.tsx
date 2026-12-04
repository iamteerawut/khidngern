"use client";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faPlus } from "@fortawesome/free-solid-svg-icons";
import { useI18n } from "@/lib/i18n";
import type { Member } from "@/lib/types";
import { chip, cx, hint, scrollRow, sectionHead } from "@/lib/ui";
import { MemberChip } from "./MemberChip";

/** The people on the trip as a scrolling row; tapping any of them (or Add) opens the People sheet. */
export function PeopleStrip({ members, meId, canEdit, onOpen }: { members: Member[]; meId: string | null; canEdit: boolean; onOpen: () => void }) {
  const { t } = useI18n();
  return (
    <>
      <div className={sectionHead}><span>{t.people}</span><span className={hint}>{canEdit ? t.tapToEdit : t.tapToView}</span></div>
      <div className={scrollRow}>
        {members.map((m) => (
          <MemberChip key={m.id} member={m} onClick={onOpen} suffix={m.id === meId && <span className="-ml-1 text-meta text-ink-soft">({t.you})</span>} />
        ))}
        {canEdit && (
          <button type="button" className={cx(chip(false, "text"), "font-semibold text-jade-deep")} onClick={onOpen}>
            <FontAwesomeIcon icon={faPlus} className="text-xs" /> {t.add}
          </button>
        )}
      </div>
    </>
  );
}
