"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { isOwner, newOwnerAccess } from "@/lib/access";
import { calcTrip } from "@/lib/calc";
import { localeTag } from "@/lib/dates";
import { downloadText } from "@/lib/download";
import { baht } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { readSnapshot, type Snapshot } from "@/lib/remote";
import type { Trip } from "@/lib/types";
import { markRevoked, shareNow, stopSharing, type ShareRecord } from "@/lib/share";
import { useToast } from "@/lib/toast";
import { serializeTrip, tripGuestFileName } from "@/lib/trip-json";
import { useTrips } from "@/lib/trips-context";
import { button, textLink } from "@/lib/ui";

export function ShareControls({ trip, shared }: { trip: Trip; shared?: ShareRecord }) {
  const { importTrip } = useTrips();
  const { t, locale } = useI18n();
  const router = useRouter();
  const toast = useToast();
  const [review, setReview] = useState<Snapshot>();
  const [revoking, setRevoking] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!shared || !isOwner(trip)) return null;

  const run = async (action: () => Promise<boolean>) => {
    setBusy(true);
    try {
      if (!await action()) toast(t.shareReviewFailed);
    } catch {
      toast(t.shareReviewFailed);
    } finally {
      setReview(undefined);
      setRevoking(false);
      setBusy(false);
    }
  };

  if (shared.revoked) {
    return (
      <div className="rounded-xl bg-sun-soft p-3 text-sm">
        <p>{t.linkRevoked}</p>
        <button className={textLink} disabled={busy} onClick={() => run(async () => {
          const id = crypto.randomUUID();
          if (importTrip({ ...trip, id, createdAt: Date.now(), ...await newOwnerAccess() }) === "failed") return false;
          router.push(`/trips/${id}`);
          return true;
        })}>{t.linkCopyNew}</button>
      </div>
    );
  }

  const compare = async () => {
    setBusy(true);
    try {
      const snapshot = await readSnapshot(trip.id);
      if (snapshot === "revoked") {
        markRevoked(trip.id, shared);
      } else if (snapshot?.revision) setReview(snapshot);
      else toast(t.shareReviewFailed);
    } finally {
      setBusy(false);
    }
  };
  const revision = review?.revision ?? shared.revision;
  const needsReview = !review && (shared.conflict || !shared.revision);

  return (
    <div className="flex flex-col gap-2 text-sm">
      {shared.conflict && <p role="alert" className="text-signal">{t.shareConflict}</p>}
      {needsReview && <button disabled={busy} className={textLink} onClick={compare}>{t.reviewShared}</button>}
      {review && !revoking && (
        <div className="space-y-2 rounded-xl bg-sun-soft p-3 wrap-anywhere">
          <p>{t.localVersion}: {trip.name} · {baht(calcTrip(trip).total)}</p>
          <p>{t.remoteVersion}: {review.trip.name} · {baht(calcTrip(review.trip).total)} · {new Date(review.publishedAt).toLocaleString(localeTag(locale))}</p>
          <button className={textLink} onClick={() => downloadText(tripGuestFileName(review.trip.name), serializeTrip(review.trip, review.publishedAt), "application/json")}>{t.downloadShared}</button>
          <p>{t.replaceWarning}</p>
          <button disabled={busy} className={button("danger", { block: true })} onClick={() => run(() => shareNow(trip, review.revision))}>{t.replaceShared}</button>
        </div>
      )}
      {revoking && <p>{t.revokeWarning}</p>}
      {!needsReview && revision && (
        <button disabled={busy} className={revoking ? button("destructive") : textLink} onClick={() => revoking ? run(() => stopSharing(trip, revision)) : setRevoking(true)}>
          {t.revokeLink}
        </button>
      )}
      {(revoking || review) && <button disabled={busy} className={button("white")} onClick={() => { setReview(undefined); setRevoking(false); }}>{t.cancel}</button>}
    </div>
  );
}
