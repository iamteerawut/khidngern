"use client";

import { useParams } from "next/navigation";
import { OwnerConflictNotice } from "@/components/OwnerConflictNotice";
import { ReportView } from "@/components/ReportView";
import { TripUnavailable } from "@/components/TripUnavailable";
import { useOfflineTripPages } from "@/lib/offline";
import { useTrip } from "@/lib/use-trip";
import { pageShell } from "@/lib/ui";

export default function ReportPage() {
  const { id } = useParams<{ id: string }>();
  const api = useTrip(id);
  useOfflineTripPages(id, !!api.trip);
  return api.trip ? <main className={`${pageShell} print:max-w-none print:p-0`}><OwnerConflictNotice /><ReportView trip={api.trip} /></main> : <TripUnavailable revoked={api.status === "revoked"} loading={api.status === "loading"} onOpenOwner={api.openOwner} />;
}
