"use client";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faChevronRight, faPlus, faReceipt } from "@fortawesome/free-solid-svg-icons";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmSheet } from "@/components/ConfirmSheet";
import { EmptyState } from "@/components/EmptyState";
import { RestoreTrip } from "@/components/CloudBackup";
import { ImportTripButton } from "@/components/ImportTripButton";
import { OwnerConflictNotice } from "@/components/OwnerConflictNotice";
import { StorageNotice } from "@/components/StorageNotice";
import { InstallPrompt } from "@/components/InstallPrompt";
import { LangToggle } from "@/components/LangToggle";
import { PersonalBalance } from "@/components/PersonalBalance";
import { PageHeader } from "@/components/PageHeader";
import { TripDetailsSheet } from "@/components/TripDetailsSheet";
import { calcTrip } from "@/lib/calc";
import { useMe } from "@/lib/me";
import { localeTag } from "@/lib/dates";
import { baht } from "@/lib/format";
import { isOwner } from "@/lib/access";
import { useI18n } from "@/lib/i18n";
import { formatRange } from "@/lib/trip-dates";
import { useOfflineStarterPages } from "@/lib/offline";
import { useToast } from "@/lib/toast";
import { useTrips } from "@/lib/trips-context";
import type { Trip } from "@/lib/types";
import { bottomBar, button, cx, ellipsis, pageShell, rows, sectionHead } from "@/lib/ui";

function TripRow({ trip }: { trip: Trip }) {
  const { t, locale } = useI18n();
  const { meId } = useMe(trip.id, trip.members);
  const { net, total } = calcTrip(trip);
  const balance = meId && (trip.expenses.length || trip.payments.length) ? net[meId] : null;
  const dates = trip.startDate && formatRange(trip.startDate, trip.endDate, localeTag(locale));

  return (
    <Link href={`/trips/${trip.id}`} className="flex items-center gap-2 bg-white px-3 py-2.5 active:bg-mist">
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-center gap-2">
          <b className={cx(ellipsis, "text-base font-semibold")}>{trip.name}</b>
          {!isOwner(trip) && <span className="shrink-0 rounded-full bg-mist px-1.5 py-0.5 text-meta text-ink-soft">{t.viewOnly}</span>}
        </span>
        <small className="text-xs text-ink-soft">{[t.memberCount(trip.members.length), dates].filter(Boolean).join(" · ")}</small>
        <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 wrap-anywhere">
          {balance !== null && <PersonalBalance net={balance} />}
          <span className={balance === null ? "text-sm font-semibold" : "text-meta text-ink-soft"}>{t.slipTotal} {baht(total)}</span>
        </span>
      </span>
      <FontAwesomeIcon icon={faChevronRight} className="text-xs text-ink-soft" />
    </Link>
  );
}

function TripGroup({ title, trips }: { title: string; trips: Trip[] }) {
  if (!trips.length) return null;
  return (
    <section>
      <h2 className={sectionHead}>{title}</h2>
      <div className={rows}>
        {trips.map((trip) => <TripRow key={trip.id} trip={trip} />)}
      </div>
    </section>
  );
}

export default function HomePage() {
  const { trips, ready, createTrip, importTrip, storageIssue } = useTrips();
  const { t } = useI18n();
  const toast = useToast();
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [pendingImport, setPendingImport] = useState<Trip | null>(null);
  useOfflineStarterPages();

  const applyImport = (trip: Trip) => {
    const result = importTrip(trip);
    if (result === "failed") return toast(t.cloudStorage);
    toast(result === "replaced" ? t.tripReplaced : t.tripImported);
    router.push(`/trips/${trip.id}`);
  };

  return (
    <main className={pageShell}>
      <PageHeader title={t.appName} sub={<span className="truncate">{t.appTagline}</span>} right={<LangToggle />} />
      <StorageNotice />
      <OwnerConflictNotice />

      {!ready && (
        <div className="animate-pulse space-y-1.5" role="status" aria-busy>
          <div className="h-14 rounded-xl bg-line" /><div className="h-14 rounded-xl bg-line" />
        </div>
      )}
      {ready && trips.length === 0 && storageIssue !== "damaged" && (
        <EmptyState icon={faReceipt} title={t.noTrips}>
          <p>{t.noTripsHint}</p>
          <p className="text-xs">{t.localModeNote}</p>
        </EmptyState>
      )}
      <TripGroup title={t.activeTrips} trips={trips.filter((trip) => trip.status === "active")} />
      <TripGroup title={t.completedTrips} trips={trips.filter((trip) => trip.status === "closed")} />

      <div className="my-3 flex flex-wrap justify-center gap-2">
        <ImportTripButton
          className="flex min-h-11 items-center gap-2 px-2 text-sm font-semibold text-jade-deep"
          onPick={(trip) => {
            if (trips.some((x) => x.id === trip.id)) setPendingImport(trip);
            else applyImport(trip);
          }}
        />
        <RestoreTrip />
      </div>
      <InstallPrompt />
      <div className={bottomBar}>
        <button type="button" className={button("primary", { grow: true })} disabled={storageIssue === "damaged"} onClick={() => setCreating(true)}><FontAwesomeIcon icon={faPlus} /> {t.newTrip}</button>
      </div>

      {creating && (
        <TripDetailsSheet
          title={t.newTrip}
          submitLabel={t.createTrip}
          initial={{ name: "" }}
          onClose={() => setCreating(false)}
          onSubmit={async (d) => {
            const trip = await createTrip(d);
            if (!trip) return toast(t.cloudStorage);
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
