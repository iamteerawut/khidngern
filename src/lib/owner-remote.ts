import { isOwner } from "./access.ts";
import { ownerTripSignature } from "./owner-trip.ts";
import { parseTripJson, serializeTrip } from "./trip-json.ts";
import type { Trip } from "./types.ts";

export const ownerTripPath = (id: string) => `/api/owner/trips/${id}`;

export function ownerTripUrl(id: string, origin = process.env.NEXT_PUBLIC_SYNC_URL ?? "") {
  return `${origin.replace(/\/$/, "")}${ownerTripPath(id)}`;
}

function revision(res: Response) {
  const tag = res.headers.get("ETag");
  return tag && /^"[1-9]\d*"$/.test(tag) ? tag : undefined;
}

export interface OwnerSnapshot {
  trip: Trip;
  revision: string;
}

export async function readOwnerTrip(id: string, secret: string, fetchImpl: typeof fetch = fetch): Promise<OwnerSnapshot | "missing" | "forbidden" | null> {
  try {
    const res = await fetchImpl(ownerTripUrl(id), {
      method: "GET",
      cache: "no-store",
      headers: { authorization: `Bearer ${secret}` },
      signal: AbortSignal.timeout(15_000),
    });
    if (res.status === 404) return "missing";
    if (res.status === 401 || res.status === 403) return "forbidden";
    if (!res.ok) return null;
    const parsed = parseTripJson(await res.text());
    const tag = revision(res);
    if (!parsed.ok || parsed.trip.id !== id || parsed.trip.ownerSecret || !tag) return null;
    return { trip: parsed.trip, revision: tag };
  } catch {
    return null;
  }
}

export type OwnerWriteResult =
  | { status: "ok"; revision: string }
  | { status: "conflict" | "unauthorized" | "error" | "closed" };

export async function writeOwnerTrip(trip: Trip, expected: string | undefined, fetchImpl: typeof fetch = fetch): Promise<OwnerWriteResult> {
  if (!isOwner(trip) || !trip.ownerSecret) return { status: "unauthorized" };
  try {
    const res = await fetchImpl(ownerTripUrl(trip.id), {
      method: "PUT",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${trip.ownerSecret}`,
        ...(expected ? { "If-Match": expected } : { "If-None-Match": "*" }),
      },
      body: serializeTrip({ ...trip, ownerSecret: undefined }),
      signal: AbortSignal.timeout(15_000),
    });
    if (res.status === 412 || res.status === 428) return { status: "conflict" };
    if (res.status === 409) return { status: "closed" };
    if (res.status === 401 || res.status === 403) return { status: "unauthorized" };
    const tag = revision(res);
    return res.ok && tag ? { status: "ok", revision: tag } : { status: "error" };
  } catch {
    return { status: "error" };
  }
}

export async function deleteOwnerTrip(trip: Trip, expected: string, fetchImpl: typeof fetch = fetch): Promise<OwnerWriteResult> {
  if (!trip.ownerSecret) return { status: "unauthorized" };
  try {
    const res = await fetchImpl(ownerTripUrl(trip.id), {
      method: "DELETE",
      headers: { authorization: `Bearer ${trip.ownerSecret}`, "If-Match": expected },
      signal: AbortSignal.timeout(15_000),
    });
    if (res.status === 412 || res.status === 428) return { status: "conflict" };
    if (res.status === 401 || res.status === 403) return { status: "unauthorized" };
    if (res.status === 404 || res.ok) return { status: "ok", revision: expected };
    return { status: "error" };
  } catch {
    return { status: "error" };
  }
}

export function sameOwnerTrip(local: Trip, remote: Trip) {
  return ownerTripSignature(local) === ownerTripSignature(remote);
}
