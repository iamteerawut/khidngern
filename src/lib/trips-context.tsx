"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { announceOwnTrip } from "./offline";
import { migrateTripRates } from "./rates";
import { tripsStore, withoutTrip, withTrip } from "./storage/trips";
import { newestFirst, newTrip } from "./trip-ops";
import type { Trip, TripDetails } from "./types";

interface TripsApi {
  trips: Trip[];
  /** False until the trips have been read from this device. */
  ready: boolean;
  createTrip: (details: TripDetails) => Trip;
  /** Adds the trip, or replaces the one with the same id (restore from backup). */
  importTrip: (trip: Trip) => "created" | "replaced";
  updateTrip: (id: string, fn: (t: Trip) => Trip) => void;
  deleteTrip: (id: string) => void;
}

const Ctx = createContext<TripsApi | null>(null);

function readTrips(): Trip[] {
  const raw = tripsStore.get();
  const migrated = raw.map(migrateTripRates);
  const changed = migrated.some((t, i) => t !== raw[i]);
  if (changed) tripsStore.set(migrated);
  return newestFirst(migrated);
}

/**
 * The trips on this device. localStorage is the source of truth: every change is applied to what is stored
 * right now (so two open tabs don't overwrite each other), and the screen follows the store.
 */
export function TripsProvider({ children }: { children: ReactNode }) {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [ready, setReady] = useState(false);

  // Client only: it reads localStorage.
  useEffect(() => {
    const load = () => setTrips(readTrips());
    queueMicrotask(() => {
      load();
      setReady(true);
    });
    return tripsStore.subscribe(load);
  }, []);

  const createTrip = useCallback((details: TripDetails) => {
    const trip = newTrip(details, crypto.randomUUID(), Date.now());
    announceOwnTrip(trip.id);
    tripsStore.set(withTrip(tripsStore.get(), trip));
    return trip;
  }, []);

  const importTrip = useCallback((trip: Trip) => {
    const current = tripsStore.get();
    const existed = current.some((x) => x.id === trip.id);
    announceOwnTrip(trip.id);
    tripsStore.set(withTrip(current, trip));
    return existed ? "replaced" : "created";
  }, []);

  const updateTrip = useCallback((id: string, fn: (t: Trip) => Trip) => {
    const current = tripsStore.get();
    const prev = current.find((x) => x.id === id);
    if (prev) tripsStore.set(withTrip(current, fn(prev)));
  }, []);

  const deleteTrip = useCallback((id: string) => {
    tripsStore.set(withoutTrip(tripsStore.get(), id));
  }, []);

  return <Ctx.Provider value={{ trips, ready, createTrip, importTrip, updateTrip, deleteTrip }}>{children}</Ctx.Provider>;
}

export function useTrips() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useTrips must be used inside <TripsProvider>");
  return v;
}
