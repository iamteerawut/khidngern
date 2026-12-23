import { guestView, isOwner, sha256Hex } from "./access.ts";
import { publishTrip } from "./remote.ts";
import { createStore } from "./storage/persistent.ts";
import { tripsStore } from "./storage/trips.ts";
import type { Trip } from "./types.ts";

/** A trip whose view-only link was sent from this device. */
export interface ShareRecord {
  /** Signature of the copy the server last accepted. */
  sent: string;
  /** The latest publish did not get through, so send again whatever the signature says. */
  failed?: true;
}

export const shareStore = createStore<Record<string, ShareRecord>>("khidngern.shared", {});

/** For view-only trips: when the copy on this device was published (ms, server time). */
export const syncedStore = createStore<Record<string, number>>("khidngern.synced", {});

/** Changes whenever something a friend would see changes. */
export const shareSignature = (trip: Trip) => sha256Hex(JSON.stringify(guestView(trip)));

/** Publishes a shared trip that has changed. Returns the new record, or null when there is nothing to do. */
export async function publishIfChanged(trip: Trip, record: ShareRecord | undefined, publish = publishTrip): Promise<ShareRecord | null> {
  if (!record || !isOwner(trip)) return null;
  const signature = await shareSignature(trip);
  if (signature === record.sent && !record.failed) return null;
  return (await publish(trip)) === "ok" ? { sent: signature } : { sent: record.sent, failed: true };
}

/** Brings every shared link up to date with what is stored now. */
export async function publishShared() {
  for (const trip of tripsStore.get()) {
    const next = await publishIfChanged(trip, shareStore.get()[trip.id]);
    // The trip may have been deleted while the request was out.
    if (next && shareStore.get()[trip.id]) shareStore.set({ ...shareStore.get(), [trip.id]: next });
  }
}

/** Call after `trip` was published by hand: from now on its link follows the trip. */
export async function markShared(trip: Trip) {
  const sent = await shareSignature(trip);
  shareStore.set({ ...shareStore.get(), [trip.id]: { sent } });
}

export function forgetShared(id: string) {
  for (const store of [shareStore, syncedStore] as const) {
    const rest: Record<string, unknown> = { ...store.get() };
    if (!(id in rest)) continue;
    delete rest[id];
    store.set(rest as never);
  }
}
