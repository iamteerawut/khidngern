"use client";

import { useToast } from "./toast";
import { useTrips } from "./trips-context";
import type { Trip } from "./types";

type LoadState = "loading" | "ready" | "missing";

/** One trip by id, with actions bound to it. */
export function useTrip(id: string) {
  const { trips, ready, updateTrip, claimTrip, deleteTrip } = useTrips();
  const toast = useToast();
  const trip = trips.find((x) => x.id === id);
  const status: LoadState = trip ? "ready" : ready ? "missing" : "loading";

  return {
    trip,
    status,
    toast,
    update: (fn: (t: Trip) => Trip) => updateTrip(id, fn),
    claim: (secret: string) => claimTrip(id, secret),
    remove: () => deleteTrip(id),
  };
}

export type TripApi = ReturnType<typeof useTrip>;
