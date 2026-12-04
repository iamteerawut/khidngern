"use client";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCopy, faFileArrowDown, faFileLines, faKey, faLink, faPen, faTrashCan } from "@fortawesome/free-solid-svg-icons";
import Link from "next/link";
import { useI18n } from "@/lib/i18n";
import { button } from "@/lib/ui";
import { Sheet } from "./Sheet";

interface Props {
  tripId: string;
  owned: boolean;
  onDetails: () => void;
  onExport: () => void;
  onCopyTripCode: () => void;
  onCopySecret: () => void;
  onCopyShareLink: () => void;
  onClaim: () => void;
  onDelete: () => void;
  onClose: () => void;
}

export function TripMenu({ tripId, owned, onDetails, onExport, onCopyTripCode, onCopySecret, onCopyShareLink, onClaim, onDelete, onClose }: Props) {
  const { t } = useI18n();

  return (
    <Sheet title={t.tripOptions} onClose={onClose}>
      <div className="flex flex-col gap-2.5">
        {owned && <button type="button" className={button("white", { block: true })} onClick={onDetails}><FontAwesomeIcon icon={faPen} /> {t.tripDetails}</button>}
        <Link href={`/trips/${tripId}/report`} className={button("white", { block: true })}><FontAwesomeIcon icon={faFileLines} /> {t.reportOpen}</Link>
        {owned && <button type="button" className={button("white", { block: true })} onClick={onExport}><FontAwesomeIcon icon={faFileArrowDown} /> {t.downloadBackup}</button>}
        {owned && <button type="button" className={button("white", { block: true })} onClick={onCopyTripCode}><FontAwesomeIcon icon={faCopy} /> {t.copyTripCode}</button>}
        {owned && <button type="button" className={button("white", { block: true })} onClick={onCopyShareLink}><FontAwesomeIcon icon={faLink} /> {t.copyShareLink}</button>}
        {owned && <button type="button" className={button("white", { block: true })} onClick={onCopySecret}><FontAwesomeIcon icon={faKey} /> {t.copyOwnerCode}</button>}
        {!owned && <button type="button" className={button("white", { block: true })} onClick={onClaim}><FontAwesomeIcon icon={faKey} /> {t.enterOwnerCode}</button>}
        <button type="button" className={button("danger", { block: true })} onClick={onDelete}><FontAwesomeIcon icon={faTrashCan} /> {t.deleteTrip}</button>
      </div>
    </Sheet>
  );
}
