"use client";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faKey, faPen, faTrashCan } from "@fortawesome/free-solid-svg-icons";
import { useI18n } from "@/lib/i18n";
import { button } from "@/lib/ui";
import { Sheet } from "./Sheet";

interface Props {
  owned: boolean;
  onDetails: () => void;
  onCopySecret: () => void;
  onClaim: () => void;
  onDelete: () => void;
  onClose: () => void;
}

export function TripMenu({ owned, onDetails, onCopySecret, onClaim, onDelete, onClose }: Props) {
  const { t } = useI18n();

  return (
    <Sheet title={t.tripSettings} onClose={onClose}>
      <div className="flex flex-col gap-2.5">
        {owned && (
          <>
            <button type="button" className={button("white", { block: true })} onClick={onDetails}><FontAwesomeIcon icon={faPen} /> {t.tripDetails}</button>
            <button type="button" className={button("white", { block: true })} onClick={onCopySecret}><FontAwesomeIcon icon={faKey} /> {t.copyOwnerCode}</button>
            <p className="mx-0.5 text-meta text-ink-soft">{t.ownerCodeKeep}</p>
          </>
        )}
        {!owned && <button type="button" className={button("white", { block: true })} onClick={onClaim}><FontAwesomeIcon icon={faKey} /> {t.enterOwnerCode}</button>}
        <button type="button" className={button("danger", { block: true })} onClick={onDelete}><FontAwesomeIcon icon={faTrashCan} /> {t.deleteTrip}</button>
      </div>
    </Sheet>
  );
}
