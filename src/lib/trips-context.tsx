"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { claimOwner, hashOwnerSecret, isOwner, keepLocalOwnerSecret, migrateTripAccess, newOwnerAccess } from "./access";
import { deleteOwnedTrip } from "./delete-trip";
import { announceOwnTrip } from "./offline";
import { clearOwnerSync, markOwnerDeleted, markOwnerDirty, pullOwnerTrip, resolveOwnerConflict, syncOwnedTrips, type OwnerConflict } from "./owner-sync";
import { migrateTripRates } from "./rates";
import { readSnapshot } from "./remote";
import { forgetShared, shareStore, stopSharing } from "./share";
import { tripsStore, withoutTrip, withTrip } from "./storage/trips";
import { newestFirst, newTrip } from "./trip-ops";
import type { Trip, TripDetails } from "./types";
import { useAutoPublish } from "./use-share";

export type StorageIssue = "damaged" | "unsaved" | null;

interface TripsApi {
  trips: Trip[];
  /** False until the trips have been read from this device. */
  ready: boolean;
  storageIssue: StorageIssue;
  conflicts: OwnerConflict[];
  createTrip: (details: TripDetails) => Promise<Trip | null>;
  /** Adds the trip, or replaces the one with the same id (restore from backup). */
  importTrip: (trip: Trip) => "created" | "replaced" | "failed";
  /** Replaces a view-only copy with a newer one. Does nothing to a trip this device owns or no longer has. */
  refreshGuest: (trip: Trip) => void;
  updateTrip: (id: string, fn: (t: Trip) => Trip) => void;
  /** Unlock a guest copy with the owner secret. */
  claimTrip: (id: string, secret: string) => Promise<boolean>;
  /** Load a private owner trip onto a phone that no longer has the local copy. */
  openOwnerTrip: (id: string, secret: string) => Promise<boolean>;
  resolveConflict: (id: string, choice: "local" | "remote") => Promise<boolean>;
  deleteTrip: (id: string) => Promise<boolean>;
}

const Ctx = createContext<TripsApi | null>(null);

function readTrips(): Trip[] {
  if (tripsStore.damaged()) return [];
  const raw = tripsStore.get();
  const migrated = raw.map((t) => migrateTripAccess(migrateTripRates(t), () => crypto.randomUUID()));
  const changed = migrated.some((t, i) => t !== raw[i]);
  if (changed) tripsStore.set(migrated);
  return newestFirst(migrated);
}

async function fillOwnerHashes() {
  if (tripsStore.damaged()) return;
  const current = tripsStore.get();
  let changed = false;
  const next: Trip[] = [];
  for (const t of current) {
    if (t.ownerSecret && !t.ownerSecretHash) {
      next.push({ ...t, ownerSecretHash: await hashOwnerSecret(t.ownerSecret) });
      changed = true;
    } else {
      next.push(t);
    }
  }
  if (changed) tripsStore.set(next);
}

/**
 * The trips on this device. The browser keeps a cache so the screen and offline use still work.
 * Owned trips also sync to D1; guests stay view-only copies.
 */
export function TripsProvider({ children }: { children: ReactNode }) {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [ready, setReady] = useState(false);
  const [storageIssue, setStorageIssue] = useState<StorageIssue>(null);
  const [conflicts, setConflicts] = useState<OwnerConflict[]>([]);

  const noteSave = useCallback((ok: boolean) => {
    setStorageIssue(tripsStore.damaged() ? "damaged" : ok ? null : "unsaved");
    return ok;
  }, []);

  const syncCloud = useCallback(() => {
    void syncOwnedTrips(tripsStore.get()).then(setConflicts).catch(() => {});
  }, []);

  // Client only: it reads localStorage.
  useEffect(() => {
    const load = () => {
      setStorageIssue(tripsStore.damaged() ? "damaged" : null);
      setTrips(readTrips());
    };
    queueMicrotask(() => {
      load();
      setReady(true);
      void fillOwnerHashes().then(syncCloud);
    });
    const onReturn = () => {
      if (navigator.onLine) syncCloud();
    };
    window.addEventListener("online", onReturn);
    document.addEventListener("visibilitychange", onReturn);
    const unsubscribe = tripsStore.subscribe(load);
    return () => {
      unsubscribe();
      window.removeEventListener("online", onReturn);
      document.removeEventListener("visibilitychange", onReturn);
    };
  }, [syncCloud]);

  const createTrip = useCallback(async (details: TripDetails) => {
    if (tripsStore.damaged()) {
      setStorageIssue("damaged");
      return null;
    }
    const trip = newTrip(details, crypto.randomUUID(), Date.now(), await newOwnerAccess());
    announceOwnTrip(trip.id);
    if (!noteSave(tripsStore.set(withTrip(tripsStore.get(), trip)))) return null;
    markOwnerDirty(trip.id);
    syncCloud();
    return trip;
  }, [noteSave, syncCloud]);

  const importTrip = useCallback((trip: Trip) => {
    if (tripsStore.damaged()) {
      setStorageIssue("damaged");
      return "failed";
    }
    const current = tripsStore.get();
    const existed = current.some((x) => x.id === trip.id);
    const incoming = keepLocalOwnerSecret(current.find((x) => x.id === trip.id), trip);
    announceOwnTrip(incoming.id);
    if (!noteSave(tripsStore.set(withTrip(current, incoming)))) return "failed";
    if (isOwner(incoming)) {
      markOwnerDirty(incoming.id);
      syncCloud();
    }
    return existed ? "replaced" : "created";
  }, [noteSave, syncCloud]);

  const refreshGuest = useCallback((incoming: Trip) => {
    const current = tripsStore.get();
    const prev = current.find((x) => x.id === incoming.id);
    if (!prev || isOwner(prev) || JSON.stringify(prev) === JSON.stringify(incoming)) return;
    noteSave(tripsStore.set(withTrip(current, incoming)));
  }, [noteSave]);

  const updateTrip = useCallback((id: string, fn: (t: Trip) => Trip) => {
    const current = tripsStore.get();
    const prev = current.find((x) => x.id === id);
    if (!prev || !isOwner(prev)) return;
    noteSave(tripsStore.set(withTrip(current, fn(prev))));
    markOwnerDirty(id);
    syncCloud();
  }, [noteSave, syncCloud]);

  const claimTrip = useCallback(async (id: string, secret: string) => {
    const current = tripsStore.get();
    const prev = current.find((x) => x.id === id);
    if (!prev) return false;
    const next = await claimOwner(prev, secret.trim());
    if (!next) return false;
    if (!noteSave(tripsStore.set(withTrip(current, next)))) return false;
    const pulled = await pullOwnerTrip(id, secret.trim());
    if (pulled) noteSave(tripsStore.set(withTrip(tripsStore.get(), pulled)));
    else {
      markOwnerDirty(id);
      syncCloud();
    }
    return true;
  }, [noteSave, syncCloud]);

  const openOwnerTrip = useCallback(async (id: string, secret: string) => {
    const pulled = await pullOwnerTrip(id, secret.trim());
    if (!pulled) return false;
    announceOwnTrip(pulled.id);
    return noteSave(tripsStore.set(withTrip(tripsStore.get(), pulled)));
  }, [noteSave]);

  const resolveConflict = useCallback(async (id: string, choice: "local" | "remote") => {
    const conflict = conflicts.find((item) => item.id === id);
    if (!conflict) return false;
    const ok = await resolveOwnerConflict(id, choice, { trip: conflict.remote, revision: conflict.revision });
    if (ok) setConflicts((current) => current.filter((item) => item.id !== id));
    return ok;
  }, [conflicts]);

  const deleteTrip = useCallback(async (id: string) => {
    const current = tripsStore.get();
    const trip = current.find((x) => x.id === id);
    if (!trip) return false;
    if (isOwner(trip)) {
      let record = shareStore.get()[id];
      if (record && !record.revoked && !record.revision) {
        const snapshot = await readSnapshot(id);
        if (snapshot === "revoked") record = { ...record, revoked: true };
        else if (snapshot?.revision) record = { ...record, revision: snapshot.revision };
      }
      const outcome = await deleteOwnedTrip(trip, record, (owned, revision) => stopSharing(owned, revision));
      if (outcome !== "deleted") return false;
      markOwnerDeleted(id, trip.ownerSecret);
    }
    if (!noteSave(tripsStore.set(withoutTrip(tripsStore.get(), id)))) return false;
    forgetShared(id);
    if (isOwner(trip)) syncCloud();
    else clearOwnerSync(id);
    return true;
  }, [noteSave, syncCloud]);

  useAutoPublish(trips);

  return <Ctx.Provider value={{ trips, ready, storageIssue, conflicts, createTrip, importTrip, refreshGuest, updateTrip, claimTrip, openOwnerTrip, resolveConflict, deleteTrip }}>{children}</Ctx.Provider>;
}

export function useTrips() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useTrips must be used inside <TripsProvider>");
  return v;
}
