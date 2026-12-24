import { parseTripJson, serializeGuestTrip } from "./trip-json.ts";
import type { Trip } from "./types.ts";

export const tripSyncPath = (id: string) => `/api/trips/${id}`;

/** Absolute when `NEXT_PUBLIC_SYNC_URL` is set; otherwise same-origin. */
export function tripSyncUrl(id: string, origin = process.env.NEXT_PUBLIC_SYNC_URL ?? "") {
  return `${origin.replace(/\/$/, "")}${tripSyncPath(id)}`;
}

export interface Snapshot {
  trip: Trip;
  publishedAt: number;
  revision?: string;
}

function revision(res: Response) {
  const tag = res.headers.get("ETag");
  return tag && /^"[1-9]\d*"$/.test(tag) ? tag : undefined;
}

export async function readSnapshot(id: string, fetchImpl: typeof fetch = fetch, signal = AbortSignal.timeout(15_000)): Promise<Snapshot | "revoked" | null> {
  try {
    const res = await fetchImpl(tripSyncUrl(id), { method: "GET", cache: "no-store", signal });
    if (res.status === 410) return "revoked";
    if (!res.ok) return null;
    const parsed = parseTripJson(await res.text());
    if (!parsed.ok || parsed.trip.id !== id || !parsed.trip.ownerSecretHash || parsed.trip.ownerSecret) return null;
    return { trip: parsed.trip, publishedAt: parsed.exportedAt, revision: revision(res) };
  } catch {
    return null;
  }
}

export type PublishResult = { status: "ok"; revision: string } | { status: "unauthorized" | "error" | "conflict" | "revoked" };

async function write(trip: Trip, method: "PUT" | "DELETE", expected: string | undefined, fetchImpl: typeof fetch): Promise<PublishResult> {
  if (!trip.ownerSecret) return { status: "unauthorized" };
  try {
    const res = await fetchImpl(tripSyncUrl(trip.id), {
      method,
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${trip.ownerSecret}`,
        ...(expected ? { "If-Match": expected } : { "If-None-Match": "*" }),
      },
      body: method === "PUT" ? await serializeGuestTrip(trip) : undefined,
      signal: AbortSignal.timeout(15_000),
    });
    if (res.status === 410 || (method === "DELETE" && res.ok)) return { status: "revoked" };
    if (res.status === 412 || res.status === 428) return { status: "conflict" };
    if (res.status === 401 || res.status === 403) return { status: "unauthorized" };
    const tag = revision(res);
    return res.ok && tag ? { status: "ok", revision: tag } : { status: "error" };
  } catch {
    return { status: "error" };
  }
}

export function publishTrip(trip: Trip, expected?: string, fetchImpl: typeof fetch = fetch) {
  return write(trip, "PUT", expected, fetchImpl);
}

export function revokeTrip(trip: Trip, expected: string, fetchImpl: typeof fetch = fetch) {
  return write(trip, "DELETE", expected, fetchImpl);
}
