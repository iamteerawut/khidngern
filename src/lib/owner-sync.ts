import { isOwner } from "./access.ts";
import { deleteOwnerTrip, readOwnerTrip, sameOwnerTrip, writeOwnerTrip, type OwnerSnapshot } from "./owner-remote.ts";
import { createStore } from "./storage/persistent.ts";
import { tripsStore, withTrip } from "./storage/trips.ts";
import type { Trip } from "./types.ts";

export interface OwnerSyncRecord {
  revision?: string;
  secret?: string;
  dirty?: true;
  deleted?: true;
  conflict?: true;
}

export const ownerSyncStore = createStore<Record<string, OwnerSyncRecord>>("khidngern.ownerSync", {});

export interface OwnerConflict {
  id: string;
  local: Trip;
  remote: Trip;
  revision: string;
}

function remember(id: string, next: OwnerSyncRecord | null) {
  const records = { ...ownerSyncStore.get() };
  if (next) records[id] = next;
  else delete records[id];
  ownerSyncStore.set(records);
}

export function markOwnerDirty(id: string) {
  const current = ownerSyncStore.get()[id] ?? {};
  if (current.conflict) return;
  remember(id, { ...current, dirty: true });
}

export function markOwnerDeleted(id: string, secret?: string) {
  const current = ownerSyncStore.get()[id] ?? {};
  remember(id, { revision: current.revision, secret: secret ?? current.secret, deleted: true });
}

export function clearOwnerSync(id: string) {
  remember(id, null);
}

function keepSecret(local: Trip | undefined, remote: Trip): Trip {
  if (local?.ownerSecret) return { ...remote, ownerSecret: local.ownerSecret };
  return remote;
}

async function upload(trip: Trip, record: OwnerSyncRecord): Promise<OwnerSyncRecord | "conflict"> {
  const result = await writeOwnerTrip(trip, record.revision);
  if (result.status === "ok") return { revision: result.revision };
  if (result.status !== "conflict") return { ...record, dirty: true };
  const remote = await readOwnerTrip(trip.id, trip.ownerSecret!);
  if (remote && remote !== "missing" && remote !== "forbidden" && sameOwnerTrip(trip, remote.trip)) {
    return { revision: remote.revision };
  }
  return "conflict";
}

export async function syncOwnedTrip(trip: Trip): Promise<OwnerConflict | null> {
  if (!isOwner(trip) || !trip.ownerSecret) return null;
  const record = ownerSyncStore.get()[trip.id] ?? {};
  if (record.conflict) {
    const remote = await readOwnerTrip(trip.id, trip.ownerSecret);
    if (!remote || remote === "missing" || remote === "forbidden") return null;
    return { id: trip.id, local: trip, remote: remote.trip, revision: remote.revision };
  }
  if (record.deleted) {
    if (!record.revision) {
      remember(trip.id, null);
      return null;
    }
    const result = await deleteOwnerTrip(trip, record.revision);
    if (result.status === "ok") remember(trip.id, null);
    return null;
  }

  if (!record.revision) {
    const remote = await readOwnerTrip(trip.id, trip.ownerSecret);
    if (remote === "missing" || remote === null) {
      const uploaded = await upload(trip, {});
      if (uploaded === "conflict") {
        remember(trip.id, { dirty: true, conflict: true });
        const again = await readOwnerTrip(trip.id, trip.ownerSecret);
        if (again && again !== "missing" && again !== "forbidden") {
          return { id: trip.id, local: trip, remote: again.trip, revision: again.revision };
        }
        return null;
      }
      remember(trip.id, uploaded);
      return null;
    }
    if (remote === "forbidden") return null;
    if (sameOwnerTrip(trip, remote.trip)) {
      remember(trip.id, { revision: remote.revision });
      return null;
    }
    remember(trip.id, { revision: remote.revision, dirty: true, conflict: true });
    return { id: trip.id, local: trip, remote: remote.trip, revision: remote.revision };
  }

  if (record.dirty) {
    const uploaded = await upload(trip, record);
    if (uploaded === "conflict") {
      const remote = await readOwnerTrip(trip.id, trip.ownerSecret);
      remember(trip.id, { revision: record.revision, dirty: true, conflict: true });
      if (remote && remote !== "missing" && remote !== "forbidden") {
        return { id: trip.id, local: trip, remote: remote.trip, revision: remote.revision };
      }
      return null;
    }
    remember(trip.id, uploaded);
    return null;
  }

  const remote = await readOwnerTrip(trip.id, trip.ownerSecret);
  if (!remote || remote === "missing" || remote === "forbidden") return null;
  if (remote.revision !== record.revision && !sameOwnerTrip(trip, remote.trip)) {
    tripsStore.set(withTrip(tripsStore.get(), keepSecret(trip, remote.trip)));
  }
  remember(trip.id, { revision: remote.revision });
  return null;
}

export async function syncOwnedTrips(trips: Trip[]): Promise<OwnerConflict[]> {
  const conflicts: OwnerConflict[] = [];
  for (const trip of trips) {
    if (!isOwner(trip)) continue;
    const conflict = await syncOwnedTrip(trip);
    if (conflict) conflicts.push(conflict);
  }
  for (const [id, record] of Object.entries(ownerSyncStore.get())) {
    if (!record.deleted || !record.secret) continue;
    if (!record.revision) {
      remember(id, null);
      continue;
    }
    const result = await deleteOwnerTrip({ id, ownerSecret: record.secret } as Trip, record.revision);
    if (result.status === "ok") remember(id, null);
  }
  return conflicts;
}

export async function resolveOwnerConflict(id: string, choice: "local" | "remote", remote: OwnerSnapshot): Promise<boolean> {
  const local = tripsStore.get().find((trip) => trip.id === id);
  if (!local || !isOwner(local)) return false;
  if (choice === "remote") {
    tripsStore.set(withTrip(tripsStore.get(), keepSecret(local, remote.trip)));
    remember(id, { revision: remote.revision });
    return true;
  }
  const uploaded = await writeOwnerTrip(local, remote.revision);
  if (uploaded.status !== "ok") return false;
  remember(id, { revision: uploaded.revision });
  return true;
}

export async function pullOwnerTrip(id: string, secret: string): Promise<Trip | null> {
  const remote = await readOwnerTrip(id, secret);
  if (!remote || remote === "missing" || remote === "forbidden") return null;
  remember(id, { revision: remote.revision });
  return { ...remote.trip, ownerSecret: secret };
}
