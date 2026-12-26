"use client";

import { calcTrip } from "@/lib/calc";
import { baht } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { useTrips } from "@/lib/trips-context";
import { button } from "@/lib/ui";

/** Stops owner sync and shows both copies until the owner picks one. */
export function OwnerConflictNotice() {
  const { conflicts, resolveConflict } = useTrips();
  const { t } = useI18n();
  if (!conflicts.length) return null;
  return (
    <div className="mb-2 space-y-1.5">
      {conflicts.map((conflict) => (
        <div key={conflict.id} className="rounded-xl bg-sun-soft p-2.5 text-xs text-sun-ink" role="alert">
          <p className="font-semibold">{t.cloudConflict}</p>
          <p className="mt-1">{t.localVersion}: {conflict.local.name} · {baht(calcTrip(conflict.local).total)}</p>
          <p>{t.cloudVersion}: {conflict.remote.name} · {baht(calcTrip(conflict.remote).total)}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className={button("white", { compact: true })} onClick={() => void resolveConflict(conflict.id, "local")}>{t.keepThisPhone}</button>
            <button type="button" className={button("white", { compact: true })} onClick={() => void resolveConflict(conflict.id, "remote")}>{t.keepCloudCopy}</button>
          </div>
        </div>
      ))}
    </div>
  );
}
