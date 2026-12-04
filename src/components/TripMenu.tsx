"use client";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faFileArrowDown, faFileLines, faPen, faTrashCan } from "@fortawesome/free-solid-svg-icons";
import Link from "next/link";
import { useI18n } from "@/lib/i18n";
import { button } from "@/lib/ui";
import { Sheet } from "./Sheet";

interface Props {
  tripId: string;
  onDetails: () => void;
  onExport: () => void;
  onDelete: () => void;
  onClose: () => void;
}

export function TripMenu({ tripId, onDetails, onExport, onDelete, onClose }: Props) {
  const { t } = useI18n();

  return (
    <Sheet title={t.tripOptions} onClose={onClose}>
      <div className="flex flex-col gap-2.5">
        <button type="button" className={button("white", { block: true })} onClick={onDetails}><FontAwesomeIcon icon={faPen} /> {t.tripDetails}</button>
        <Link href={`/trips/${tripId}/report`} className={button("white", { block: true })}><FontAwesomeIcon icon={faFileLines} /> {t.reportOpen}</Link>
        <button type="button" className={button("white", { block: true })} onClick={onExport}><FontAwesomeIcon icon={faFileArrowDown} /> {t.downloadBackup}</button>
        <button type="button" className={button("danger", { block: true })} onClick={onDelete}><FontAwesomeIcon icon={faTrashCan} /> {t.deleteTrip}</button>
      </div>
    </Sheet>
  );
}
