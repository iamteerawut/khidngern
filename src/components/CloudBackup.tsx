"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { isOwner } from "@/lib/access";
import { backupTrip, deleteBackup, restoreTrip } from "@/lib/cloud-backup";
import { useI18n } from "@/lib/i18n";
import { tripsStore } from "@/lib/storage/trips";
import { useToast } from "@/lib/toast";
import { useTrips } from "@/lib/trips-context";
import type { Trip } from "@/lib/types";
import { button, hint, textInput } from "@/lib/ui";

const summary = "cursor-pointer py-2 text-sm font-semibold text-jade-deep";
const panel = "flex flex-col gap-2.5 text-left";

export function BackupTrip({ trip }: { trip: Trip }) {
  const { t } = useI18n();
  const toast = useToast();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  if (!isOwner(trip)) return null;

  async function upload() {
    setBusy(true);
    try {
      setCode(await backupTrip(trip));
    } catch (error) {
      toast(error instanceof RangeError ? t.cloudLarge : t.cloudFailed);
    } finally {
      setBusy(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      toast(t.tripCodeCopied);
    } catch {
      toast(t.couldntCopyTripCode);
    }
  }

  return (
    <details>
      <summary className={summary}>{t.cloudBackup}</summary>
      <div className={panel} aria-busy={busy}>
        <p className={hint}>{t.cloudHint}</p>
        {code ? (
          <>
            <p className={hint} role="status">{t.cloudKeep}</p>
            <textarea className={textInput + " font-mono break-all"} rows={5} readOnly spellCheck={false}
              aria-label={t.cloudCode} value={code} onFocus={(e) => e.currentTarget.select()} />
            <button type="button" className={button("primary")} onClick={copy}>{t.copyCode}</button>
          </>
        ) : (
          <button type="button" className={button("white")} disabled={busy} onClick={upload}>{busy ? "…" : t.cloudUpload}</button>
        )}
      </div>
    </details>
  );
}

export function RestoreTrip() {
  const { t } = useI18n();
  const { ready, importTrip } = useTrips();
  const toast = useToast();
  const router = useRouter();
  const [code, setCode] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const disabled = !ready || busy || !code.trim();

  async function submit() {
    setBusy(true);
    try {
      if (confirming) {
        await deleteBackup(code);
        setCode("");
        toast(t.cloudDeleted);
        return;
      }
      const trip = await restoreTrip(code);
      try {
        if (tripsStore.get().some((local) => local.id === trip.id)) throw new Error("Trip already exists");
        if (importTrip(trip) === "failed") throw new Error("save");
      } catch {
        toast(t.cloudStorage);
        return;
      }
      setCode("");
      toast(t.tripImported);
      router.push("/trips/" + trip.id);
    } catch {
      toast(t.cloudUnavailable);
    } finally {
      setConfirming(false);
      setBusy(false);
    }
  }

  return (
    <details className="mt-2" onToggle={(e) => {
      if (!e.currentTarget.open) {
        setConfirming(false);
        setCode("");
      }
    }}>
      <summary className={summary}>{t.cloudManage}</summary>
      <div className={panel} aria-busy={busy}>
        <p className={hint}>{t.cloudPaste}</p>
        <input type="password" autoComplete="off" spellCheck={false} className={textInput} maxLength={256}
          aria-label={t.cloudCode} placeholder={t.cloudCode} disabled={busy || confirming}
          value={code} onChange={(e) => setCode(e.target.value)} />
        {confirming ? (
          <>
            <p role="alert" className={hint}>{t.cloudConfirm}</p>
            <button type="button" className={button("white")} disabled={busy} onClick={() => setConfirming(false)}>{t.cancel}</button>
            <button type="button" className={button("destructive")} disabled={disabled} onClick={submit}>{t.cloudDelete}</button>
          </>
        ) : (
          <>
            <button type="button" className={button("primary")} disabled={disabled} onClick={submit}>{t.cloudRestore}</button>
            <button type="button" className={button("danger")} disabled={disabled} onClick={() => setConfirming(true)}>{t.cloudDelete}</button>
          </>
        )}
      </div>
    </details>
  );
}
