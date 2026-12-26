"use client";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowUpFromBracket, faQrcode, faChevronRight, faCopy, faFileArrowDown, faFileLines, faKey, faLink, faPen, faTrashCan } from "@fortawesome/free-solid-svg-icons";
import Link from "next/link";
import { useState } from "react";
import { useToast } from "@/lib/toast";
import { useI18n } from "@/lib/i18n";
import type { ShareRecord } from "@/lib/share";
import { button, cx, disclosureIcon, disclosureRow } from "@/lib/ui";
import { QrCode } from "./QrCode";
import { ShareControls } from "./ShareControls";
import { BackupTrip } from "./CloudBackup";
import type { Trip } from "@/lib/types";
import { Sheet } from "./Sheet";

interface Props {
  trip: Trip;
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

export function TripMenu({ trip, owned, shared, onDetails, onExport, onCopyTripCode, onCopySecret, onCopyShareLink, onClaim, onDelete, onClose }: Props) {
  const tripId = trip.id;
  const { t } = useI18n();
  const [showQr, setShowQr] = useState(false);
  const canShare = !shared?.revoked && !shared?.conflict;
  const published = owned && canShare && shared?.sent && !shared.failed;
  const toast = useToast();

  if (published && showQr) {
    const url = new URL(`/trips/${encodeURIComponent(tripId)}`, location.origin).href;
    const send = async () => {
      try {
        await navigator.share({ url });
      } catch (error) {
        if (!(error instanceof DOMException && error.name === "AbortError")) toast(t.sendTripFailed);
      }
    };
    return (
      <Sheet key="qr" title={t.shareTripQr} onClose={() => setShowQr(false)}>
        <div className="mb-2 flex flex-col items-center rounded-xl bg-white p-2.5 text-center [&>svg]:h-auto [&>svg]:max-w-full">
          <QrCode value={url} label={t.shareTripQr} />
          <p className="text-sm text-ink-soft">{t.shareTripHint}</p>
        </div>
        {typeof navigator.share === "function" && (
          <button type="button" className={button("primary", { block: true })} onClick={send}>
            <FontAwesomeIcon icon={faArrowUpFromBracket} /> {t.sendTripLink}
          </button>
        )}
      </Sheet>
    );
  }

  return (
    <Sheet title={t.tripOptions} onClose={onClose}>
      <div className="flex flex-col gap-2.5">
        {owned && (
          <>
            {canShare && (
              <>
                <button type="button" className={button("primary", { block: true })} onClick={onCopyShareLink}><FontAwesomeIcon icon={faLink} /> {t.copyShareLink}</button>
                <p className={cx("mx-0.5 mb-1 text-meta", shared?.failed ? "text-signal" : "text-ink-soft")} role="status">
                  {!shared ? t.shareStartHint : shared.failed ? t.shareBehind : t.shareAuto}
                </p>
                {published && (
                  <button type="button" className={button("white", { block: true })} onClick={() => setShowQr(true)}>
                    <FontAwesomeIcon icon={faQrcode} /> {t.shareTripQr}
                  </button>
                )}
              </>
            )}
            <ShareControls trip={trip} shared={shared} />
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
              <BackupTrip trip={trip} />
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
