"use client";

import { useEffect, useState } from "react";
import { isOwner } from "./access";
import { readSnapshot } from "./remote";
import { useToast } from "./toast";
import { keepDocumentTitle, tripDocumentTitle } from "./trip-title";
import { useTrips } from "./trips-context";
import type { Trip } from "./types";
import { useGuestSync } from "./use-share";

type LoadState = "loading" | "ready" | "missing" | "revoked";

/** One trip by id, with actions bound to it. */
export function useTrip(id: string) {
  const { trips, ready, updateTrip, claimTrip, deleteTrip, importTrip, refreshGuest, openOwnerTrip } = useTrips();
  const toast = useToast();
  const trip = trips.find((x) => x.id === id);
  const sync = useGuestSync(id, !!trip && !isOwner(trip), refreshGuest);
  useEffect(() => {
    if (!trip) return;
    return keepDocumentTitle(tripDocumentTitle(trip.name));
  }, [trip]);
  const [miss, setMiss] = useState<{ id: string; status: "missing" | "revoked" }>();

  useEffect(() => {
    if (!ready || trip) return;
    let cancelled = false;
    void readSnapshot(id).then((incoming) => {
      if (cancelled) return;
      if (incoming && incoming !== "revoked") {
        if (importTrip(incoming.trip) === "failed") setMiss({ id, status: "missing" });
      }
      else setMiss({ id, status: incoming === "revoked" ? "revoked" : "missing" });
    });
    return () => {
      cancelled = true;
    };
  }, [ready, trip, id, importTrip]);

  const status: LoadState = trip ? "ready" : !ready || miss?.id !== id ? "loading" : miss.status;

  return {
    trip,
    status,
    sync,
    toast,
    update: (fn: (t: Trip) => Trip) => updateTrip(id, fn),
    claim: (secret: string) => claimTrip(id, secret),
    openOwner: (secret: string) => openOwnerTrip(id, secret),
    remove: () => deleteTrip(id),
  };
}

export type TripApi = ReturnType<typeof useTrip>;
