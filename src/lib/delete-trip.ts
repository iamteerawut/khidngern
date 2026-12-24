import type { ShareRecord } from "./share.ts";
import type { Trip } from "./types.ts";

/** Revoke a live shared copy first. A failed revoke must not delete the local trip. */
export async function deleteOwnedTrip(
  trip: Trip,
  record: ShareRecord | undefined,
  revoke: (trip: Trip, revision: string) => Promise<boolean>,
): Promise<"deleted" | "revoke-failed"> {
  if (!record || record.revoked) return "deleted";
  if (!record.revision) return "revoke-failed";
  return (await revoke(trip, record.revision)) ? "deleted" : "revoke-failed";
}
