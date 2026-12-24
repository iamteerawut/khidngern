"use client";

import { useParams } from "next/navigation";
import { ReportView } from "@/components/ReportView";
import { TripUnavailable } from "@/components/TripUnavailable";
import { useOfflineTripPages } from "@/lib/offline";
import { useTrip } from "@/lib/use-trip";
import { pageShell } from "@/lib/ui";

export default function ReportPage() {
  const { id } = useParams<{ id: string }>();
  const { trip, status } = useTrip(id);
  useOfflineTripPages(id, !!trip);
  return trip ? <main className={`${pageShell} print:max-w-none print:p-0`}><ReportView trip={trip} /></main> : <TripUnavailable revoked={status === "revoked"} loading={status === "loading"} />;
}
