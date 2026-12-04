import { parseTripJson, serializeGuestTrip } from "./trip-json.ts";
import type { Trip } from "./types.ts";

export const tripSyncPath = (id: string) => `/api/trips/${id}`;

/** Absolute when `NEXT_PUBLIC_SYNC_URL` is set; otherwise same-origin. */
export function tripSyncUrl(id: string, origin = process.env.NEXT_PUBLIC_SYNC_URL ?? "") {
  return `${origin.replace(/\/$/, "")}${tripSyncPath(id)}`;
}

export async function fetchRemoteTrip(id: string, fetchImpl: typeof fetch = fetch): Promise<Trip | null> {
  try {
    const res = await fetchImpl(tripSyncUrl(id), { method: "GET" });
    if (!res.ok) return null;
    const parsed = parseTripJson(await res.text());
    return parsed.ok ? parsed.trip : null;
  } catch {
    return null;
  }
}

export type PublishResult = "ok" | "unauthorized" | "error";

export async function publishTrip(trip: Trip, fetchImpl: typeof fetch = fetch): Promise<PublishResult> {
  if (!trip.ownerSecret) return "unauthorized";
  try {
    const res = await fetchImpl(tripSyncUrl(trip.id), {
      method: "PUT",
      headers: { "content-type": "application/json", authorization: `Bearer ${trip.ownerSecret}` },
      body: await serializeGuestTrip(trip),
    });
    return res.ok ? "ok" : res.status === 401 || res.status === 403 ? "unauthorized" : "error";
  } catch {
    return "error";
  }
}
