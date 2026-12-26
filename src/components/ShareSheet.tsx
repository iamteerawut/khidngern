"use client";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faLink } from "@fortawesome/free-solid-svg-icons";
import { useEffect, useRef, useState } from "react";
import { useToast } from "@/lib/toast";
import { useI18n } from "@/lib/i18n";
import { shareNow, type ShareRecord } from "@/lib/share";
import { button, cx } from "@/lib/ui";
import { QrCode } from "./QrCode";
import { ShareControls } from "./ShareControls";
import type { Trip } from "@/lib/types";
import { Sheet } from "./Sheet";

interface Props {
  trip: Trip;
  shared?: ShareRecord;
  onClose: () => void;
}

export function ShareSheet({ trip, shared, onClose }: Props) {
  const { t } = useI18n();
  const toast = useToast();
  const canShare = !shared?.revoked && !shared?.conflict;
  const published = canShare && !!shared?.sent && !shared.failed;
  const publishing = useRef(false);
  const [busy, setBusy] = useState(canShare && !published);
  const url = typeof window === "undefined" ? "" : `${window.location.origin}/trips/${trip.id}`;

  useEffect(() => {
    if (!canShare || published || publishing.current) return;
    publishing.current = true;
    setBusy(true);
    void shareNow(trip).then((ok) => {
      publishing.current = false;
      setBusy(false);
      if (!ok) toast(t.shareReviewFailed);
    });
  }, [canShare, published, t.shareReviewFailed, toast, trip]);

  const copyShareLink = async () => {
    if (!published && !await shareNow(trip)) return toast(t.shareReviewFailed);
    try {
      if (!navigator.clipboard?.writeText) throw new Error("no clipboard");
      await navigator.clipboard.writeText(url);
      toast(t.shareLinkCopied);
    } catch {
      toast(t.couldntCopyLink);
    }
  };

  return (
    <Sheet title={t.share} onClose={onClose}>
      <div className="flex flex-col gap-2.5">
        {canShare && (
          <>
            <div className="flex flex-col items-center rounded-xl bg-white p-2.5 text-center [&>svg]:h-auto [&>svg]:max-w-full">
              {published && url ? (
                <QrCode value={url} label={t.shareTripQr} />
              ) : (
                <div className="grid size-[232px] max-w-full place-items-center text-sm text-ink-soft" role="status">
                  {busy ? t.sharePreparing : t.shareReviewFailed}
                </div>
              )}
              <p className="text-sm text-ink-soft">{t.shareTripHint}</p>
            </div>
            <button type="button" className={button("primary", { block: true })} disabled={busy || !url} onClick={() => void copyShareLink()}>
              <FontAwesomeIcon icon={faLink} /> {t.copyShareLink}
            </button>
            <p className={cx("mx-0.5 text-meta", shared?.failed ? "text-signal" : "text-ink-soft")} role="status">
              {!shared ? t.shareStartHint : shared.failed ? t.shareBehind : t.shareAuto}
            </p>
          </>
        )}
        <ShareControls trip={trip} shared={shared} />
      </div>
    </Sheet>
  );
}
