"use client";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faChevronRight, faCopy, faFileArrowDown, faFileLines, faKey, faLink, faPen, faTrashCan } from "@fortawesome/free-solid-svg-icons";
import Link from "next/link";
import { useI18n } from "@/lib/i18n";
import type { ShareRecord } from "@/lib/share";
import { button, cx, disclosureIcon, disclosureRow } from "@/lib/ui";
import { Sheet } from "./Sheet";

interface Props {
  tripId: string;
  owned: boolean;
  /** Set once the view-only link has been sent from this device. */
  shared?: ShareRecord;
  onDetails: () => void;
  onExport: () => void;
  onCopyTripCode: () => void;
  onCopySecret: () => void;
  onCopyShareLink: () => void;
  onClaim: () => void;
  onDelete: () => void;
  onClose: () => void;
}

export function TripMenu({ tripId, owned, shared, onDetails, onExport, onCopyTripCode, onCopySecret, onCopyShareLink, onClaim, onDelete, onClose }: Props) {
  const { t } = useI18n();

  return (
    <Sheet title={t.tripOptions} onClose={onClose}>
      <div className="flex flex-col gap-2.5">
        {owned && (
          <>
            <button type="button" className={button("primary", { block: true })} onClick={onCopyShareLink}><FontAwesomeIcon icon={faLink} /> {t.copyShareLink}</button>
            <p className={cx("mx-0.5 mb-1 text-meta", shared?.failed ? "text-signal" : "text-ink-soft")} role="status">
              {!shared ? t.shareStartHint : shared.failed ? t.shareBehind : t.shareAuto}
            </p>
            <button type="button" className={button("white", { block: true })} onClick={onDetails}><FontAwesomeIcon icon={faPen} /> {t.tripDetails}</button>
          </>
        )}
        <Link href={`/trips/${tripId}/report`} className={button("white", { block: true })}><FontAwesomeIcon icon={faFileLines} /> {t.reportOpen}</Link>
        {owned && (
          <details className="group">
            <summary className={disclosureRow}>
              <span className="flex-1">{t.menuBackup}</span>
              <FontAwesomeIcon icon={faChevronRight} className={disclosureIcon} />
            </summary>
            <div className="flex flex-col gap-2.5">
              <p className="mx-0.5 text-meta text-ink-soft">{t.backupPrivate}</p>
              <button type="button" className={button("white", { block: true })} onClick={onExport}><FontAwesomeIcon icon={faFileArrowDown} /> {t.downloadBackup}</button>
              <button type="button" className={button("white", { block: true })} onClick={onCopyTripCode}><FontAwesomeIcon icon={faCopy} /> {t.copyTripCode}</button>
              <button type="button" className={button("white", { block: true })} onClick={onCopySecret}><FontAwesomeIcon icon={faKey} /> {t.copyOwnerCode}</button>
            </div>
          </details>
        )}
        {!owned && <button type="button" className={button("white", { block: true })} onClick={onClaim}><FontAwesomeIcon icon={faKey} /> {t.enterOwnerCode}</button>}
        <button type="button" className={button("danger", { block: true })} onClick={onDelete}><FontAwesomeIcon icon={faTrashCan} /> {t.deleteTrip}</button>
      </div>
    </Sheet>
  );
}
