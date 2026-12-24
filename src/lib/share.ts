import { guestView, isOwner, sha256Hex } from "./access.ts";
import { parseTripJson, serializeGuestTrip } from "./trip-json.ts";
import { publishTrip, readSnapshot, revokeTrip } from "./remote.ts";
import { createStore } from "./storage/persistent.ts";
import { tripsStore } from "./storage/trips.ts";
import type { Trip } from "./types.ts";

/** A trip whose view-only link was sent from this device. */
export interface ShareRecord {
  /** Signature of the copy the server last accepted. */
  sent: string;
  /** The latest publish did not get through, so send again whatever the signature says. */
  failed?: true;
  revision?: string;
  conflict?: true;
  revoked?: true;
}

export const shareStore = createStore<Record<string, ShareRecord>>("khidngern.shared", {});

/** For view-only trips: when the copy on this device was published (ms, server time). */
export const syncedStore = createStore<Record<string, number>>("khidngern.synced", {});

/** Changes whenever something a friend would see changes. */
export const shareSignature = (trip: Trip) => sha256Hex(JSON.stringify(guestView(trip)));

async function send(trip: Trip, record: ShareRecord, publish = publishTrip, read = readSnapshot): Promise<ShareRecord> {
  const sent = await shareSignature(trip);
  const result = await publish(trip, record.revision);
  if (result.status === "ok") return { sent, revision: result.revision };
  const base = { sent: record.sent, ...(record.revision && { revision: record.revision }) };
  if (result.status === "revoked") return { ...base, revoked: true };
  if (result.status !== "conflict") return { ...base, failed: true };

  // A previous write may have succeeded but lost its response. Only adopt
  // the server revision if the normalized guest snapshots are identical.
  const snapshot = await read(trip.id);
  if (snapshot === "revoked") return { ...base, revoked: true };
  if (snapshot?.revision) {
    const local = parseTripJson(await serializeGuestTrip(trip));
    const remote = parseTripJson(await serializeGuestTrip(snapshot.trip));
    if (local.ok && remote.ok && JSON.stringify(local.trip) === JSON.stringify(remote.trip)) {
      return { sent, revision: snapshot.revision };
    }
  }
  return { ...base, conflict: true };
}

export async function publishIfChanged(trip: Trip, record: ShareRecord | undefined, publish = publishTrip, read = readSnapshot): Promise<ShareRecord | null> {
  if (!record || record.revoked || record.conflict || !isOwner(trip)) return null;
  if (!record.failed && await shareSignature(trip) === record.sent) return null;
  return send(trip, record, publish, read);
}

// Check the local record again after network I/O: another tab may have
// already published, revoked the link, or removed this trip.
function remember(id: string, before: ShareRecord | undefined, next: ShareRecord) {
  const records = shareStore.get();
  if (JSON.stringify(records[id]) !== JSON.stringify(before)) return false;
  if (!tripsStore.get().some((t) => t.id === id && isOwner(t))) return false;
  shareStore.set({ ...records, [id]: next });
  return true;
}

export async function publishShared() {
  for (const id of Object.keys(shareStore.get())) {
    // Re-read after each preceding request so an old snapshot cannot be
    // paired with a revision another tab has just acknowledged.
    const record = shareStore.get()[id];
    const trip = tripsStore.get().find((item) => item.id === id);
    if (!trip) continue;
    const next = await publishIfChanged(trip, record);
    if (next) remember(trip.id, record, next);
  }
}

/** An explicit replacement uses only the revision the owner just reviewed. */
export async function shareNow(trip: Trip, reviewed?: string) {
  const record = shareStore.get()[trip.id];
  if (record?.revoked || (record?.conflict && !reviewed)) return false;
  const next = await send(trip, { sent: record?.sent ?? "", revision: reviewed ?? record?.revision });
  if (!record && next.failed) return false;
  return remember(trip.id, record, next) && !next.failed && !next.conflict && !next.revoked;
}

export function markRevoked(id: string, record: ShareRecord) {
  return remember(id, record, { sent: record.sent, revoked: true });
}

export async function stopSharing(trip: Trip, revision: string) {
  const record = shareStore.get()[trip.id];
  if (!record) return false;
  const result = await revokeTrip(trip, revision);
  if (result.status === "conflict") remember(trip.id, record, { ...record, conflict: true });
  if (result.status !== "revoked") return false;
  return markRevoked(trip.id, record);
}

export function forgetShared(id: string) {
  for (const store of [shareStore, syncedStore] as const) {
    const rest: Record<string, unknown> = { ...store.get() };
    if (!(id in rest)) continue;
    delete rest[id];
    store.set(rest as never);
  }
}
