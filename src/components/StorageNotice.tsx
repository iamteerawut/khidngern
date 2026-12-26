"use client";

import { downloadText } from "@/lib/download";
import { useI18n } from "@/lib/i18n";
import { tripsStore } from "@/lib/storage/trips";
import { useTrips } from "@/lib/trips-context";
import { button } from "@/lib/ui";

/** Damaged trip storage, or a save that did not reach this device. */
export function StorageNotice() {
  const { storageIssue } = useTrips();
  const { t } = useI18n();
  if (!storageIssue) return null;
  const damaged = storageIssue === "damaged";
  return (
    <div className="mb-2 rounded-xl bg-signal-soft p-2.5 text-xs text-signal" role="alert">
      <p className="font-semibold">{damaged ? t.storageDamaged : t.cloudStorage}</p>
      {damaged && <p className="mt-1">{t.storageDamagedHint}</p>}
      {damaged && (
        <button
          type="button"
          className={`${button("white", { compact: true })} mt-2`}
          onClick={() => downloadText("khidngern-damaged-trips.json", tripsStore.raw() ?? "", "application/json")}
        >
          {t.downloadDamaged}
        </button>
      )}
    </div>
  );
}
