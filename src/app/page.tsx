"use client";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCircleInfo, faLock, faPlus, faReceipt, faSuitcaseRolling } from "@fortawesome/free-solid-svg-icons";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmSheet } from "@/components/ConfirmSheet";
import { EmptyState } from "@/components/EmptyState";
import { ImportTripButton } from "@/components/ImportTripButton";
import { InstallPrompt } from "@/components/InstallPrompt";
import { LangToggle } from "@/components/LangToggle";
import { PageHeader } from "@/components/PageHeader";
import { TripDetailsSheet } from "@/components/TripDetailsSheet";
import { calcTrip } from "@/lib/calc";
import { tripColor } from "@/lib/constants";
import { localeTag } from "@/lib/dates";
import { baht, readableBg } from "@/lib/format";
import { isOwner } from "@/lib/access";
import { useI18n } from "@/lib/i18n";
import { formatRange } from "@/lib/trip-dates";
import { useOfflineStarterPages } from "@/lib/offline";
import { useToast } from "@/lib/toast";
import { useTrips } from "@/lib/trips-context";
import type { Trip } from "@/lib/types";
import { bottomBar, button, ellipsis, pageShell, rows, sectionHead } from "@/lib/ui";

export default function HomePage() {
  const { trips, ready, createTrip, importTrip } = useTrips();
  const { t, locale } = useI18n();
  const toast = useToast();
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [pendingImport, setPendingImport] = useState<Trip | null>(null);
  useOfflineStarterPages();

  const applyImport = (trip: Trip) => {
    const result = importTrip(trip);
    toast(result === "replaced" ? t.tripReplaced : t.tripImported);
    router.push(`/trips/${trip.id}`);
  };

  return (
    <main className={pageShell}>
      <PageHeader title={t.appName} sub={<span className="truncate">{t.appTagline}</span>} right={<LangToggle />} />

      {ready && trips.length === 0 && (
        <p className="mb-2 flex items-center gap-2 rounded-xl bg-sun-soft px-3.5 py-2.5 text-sm text-sun-ink">
          <FontAwesomeIcon icon={faCircleInfo} />{t.localModeNote}
        </p>
      )}
      <InstallPrompt />
      <div className={sectionHead}><span>{t.myTrips}</span></div>
      {!ready && (
        <div className="animate-pulse space-y-2" role="status" aria-busy>
          <div className="h-[76px] rounded-2xl bg-line" /><div className="h-[76px] rounded-2xl bg-line" />
        </div>
      )}
      {ready && trips.length === 0 && <EmptyState icon={faReceipt} title={t.noTrips}><p>{t.noTripsHint}</p></EmptyState>}
      {trips.length > 0 && (
        <div className={rows}>
          {trips.map((tr) => (
            <Link key={tr.id} href={`/trips/${tr.id}`} className="flex min-h-[76px] items-center gap-3.5 bg-white p-3.5">
              <span className="grid size-12 shrink-0 place-items-center rounded-[14px] text-xl text-white" style={{ background: tr.status === "closed" ? "#8e8e93" : readableBg(tripColor(tr.id)) }} aria-hidden>
                <FontAwesomeIcon icon={tr.status === "closed" ? faLock : faSuitcaseRolling} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <b className={`${ellipsis} text-base font-semibold`}>{tr.name}</b>
                {tr.startDate && <small className="text-meta text-ink-soft">{formatRange(tr.startDate, tr.endDate, localeTag(locale))}</small>}
                <small className="text-meta text-ink-soft">{t.memberCount(tr.members.length)}{!isOwner(tr) && ` · ${t.viewOnly}`}</small>
              </span>
              <span className="font-bold">{baht(calcTrip(tr).total)}</span>
            </Link>
          ))}
        </div>
      )}

      <div className={bottomBar}>
        <ImportTripButton
          className={button("white")}
          onPick={(trip) => {
            if (trips.some((x) => x.id === trip.id)) setPendingImport(trip);
            else applyImport(trip);
          }}
        />
        <button type="button" className={button("primary", { grow: true })} onClick={() => setCreating(true)}><FontAwesomeIcon icon={faPlus} /> {t.newTrip}</button>
      </div>

      {creating && (
        <TripDetailsSheet
          title={t.newTrip}
          submitLabel={t.createTrip}
          initial={{ name: "" }}
          onClose={() => setCreating(false)}
          onSubmit={async (d) => {
            const trip = await createTrip(d);
            router.push(`/trips/${trip.id}`);
          }}
        />
      )}
      {pendingImport && (
        <ConfirmSheet
          danger
          title={t.importTrip}
          message={t.confirmReplaceTrip(pendingImport.name)}
          confirmLabel={t.replaceTrip}
          onClose={() => setPendingImport(null)}
          onConfirm={() => {
            applyImport(pendingImport);
            setPendingImport(null);
          }}
        />
      )}
    </main>
  );
}
