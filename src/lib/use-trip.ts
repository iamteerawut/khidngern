"use client";

import { useEffect, useState } from "react";
import { isOwner } from "./access";
import { fetchRemoteTrip } from "./remote";
import { useToast } from "./toast";
import { useTrips } from "./trips-context";
import type { Trip } from "./types";
import { useGuestSync } from "./use-share";

type LoadState = "loading" | "ready" | "missing";

/** One trip by id, with actions bound to it. */
export function useTrip(id: string) {
  const { trips, ready, updateTrip, claimTrip, deleteTrip, importTrip, refreshGuest } = useTrips();
  const toast = useToast();
  const trip = trips.find((x) => x.id === id);
  const sync = useGuestSync(id, !!trip && !isOwner(trip), refreshGuest);
  const [missId, setMissId] = useState<string | null>(null);

  useEffect(() => {
    if (!ready || trip) return;
    let cancelled = false;
    void fetchRemoteTrip(id).then((incoming) => {
      if (cancelled) return;
      if (incoming) importTrip(incoming.trip);
      else setMissId(id);
    });
    return () => {
      cancelled = true;
    };
  }, [ready, trip, id, importTrip]);

  const status: LoadState = trip ? "ready" : !ready || missId !== id ? "loading" : "missing";

  return {
    trip,
    status,
    sync,
    toast,
    update: (fn: (t: Trip) => Trip) => updateTrip(id, fn),
    claim: (secret: string) => claimTrip(id, secret),
    remove: () => deleteTrip(id),
  };
}

export type TripApi = ReturnType<typeof useTrip>;
