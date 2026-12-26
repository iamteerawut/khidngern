import { guestView, hashOwnerSecret } from "./access.ts";
import { closedTripLocked, ownerTripPayload, ownerTripSignature, partsFromTrip, tripFromParts, tripRefsOk, type OwnerTripParts, type ShareState } from "./owner-trip.ts";
import { MAX_TRIP_BODY } from "./trip-api.ts";
import { parseTripJson, serializeTrip } from "./trip-json.ts";
import type { Trip } from "./types.ts";

export interface StoredOwnerTrip {
  parts: OwnerTripParts;
  trip: Trip;
}

export interface OwnerStore {
  get: (id: string) => Promise<StoredOwnerTrip | null>;
  /** Insert revision 1, or replace only the live predecessor for the same owner. */
  commit: (parts: OwnerTripParts, expectedRevision: number) => Promise<boolean>;
  remove: (id: string, ownerSecretHash: string, expectedRevision: number) => Promise<boolean>;
  setShareState: (id: string, ownerSecretHash: string, shareState: ShareState) => Promise<boolean>;
}

export function memoryOwnerStore(init: Record<string, OwnerTripParts> = {}): OwnerStore {
  const data = new Map(Object.entries(init).map(([id, parts]) => [id, parts]));
  const wrap = (parts: OwnerTripParts): StoredOwnerTrip => ({ parts, trip: tripFromParts(parts) });
  return {
    get: async (id) => {
      const parts = data.get(id);
      return parts ? wrap(parts) : null;
    },
    commit: async (parts, expectedRevision) => {
      const current = data.get(parts.trip.id);
      if ((current?.trip.revision ?? 0) !== expectedRevision) return false;
      if (!current && parts.trip.revision !== 1) return false;
      if (current && current.trip.ownerSecretHash !== parts.trip.ownerSecretHash) return false;
      if (current && current.trip.shareState === "revoked") return false;
      data.set(parts.trip.id, parts);
      return true;
    },
    remove: async (id, ownerSecretHash, expectedRevision) => {
      const current = data.get(id);
      if (!current || current.trip.ownerSecretHash !== ownerSecretHash || current.trip.revision !== expectedRevision) return false;
      data.delete(id);
      return true;
    },
    setShareState: async (id, ownerSecretHash, shareState) => {
      const current = data.get(id);
      if (!current || current.trip.ownerSecretHash !== ownerSecretHash) return false;
      data.set(id, { ...current, trip: { ...current.trip, shareState } });
      return true;
    },
  };
}

const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, PUT, DELETE, OPTIONS",
  "access-control-allow-headers": "authorization, content-type, if-match, if-none-match",
  "access-control-expose-headers": "ETag",
  "cache-control": "no-store, no-transform",
};

const jsonHeaders = { ...cors, "content-type": "application/json; charset=utf-8" };
const tag = (revision: number) => '"' + revision + '"';

function reply(status: number, body?: string, revision?: number) {
  const headers = new Headers(body ? jsonHeaders : cors);
  if (revision !== undefined) headers.set("ETag", tag(revision));
  return new Response(body ?? null, { status, headers });
}

function bytesEqual(left: ArrayBuffer, right: ArrayBuffer): boolean {
  const subtle = crypto.subtle as SubtleCrypto & { timingSafeEqual?: (a: BufferSource, b: BufferSource) => boolean };
  if (typeof subtle.timingSafeEqual === "function") return subtle.timingSafeEqual(left, right);
  const a = new Uint8Array(left);
  const b = new Uint8Array(right);
  let diff = a.length ^ b.length;
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return diff === 0;
}

async function hashesEqual(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [left, right] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(a)),
    crypto.subtle.digest("SHA-256", enc.encode(b)),
  ]);
  return bytesEqual(left, right);
}

function bearerSecret(request: Request): string | null {
  const raw = request.headers.get("authorization");
  if (!raw) return null;
  const match = raw.match(/^Bearer\s+(\S+)$/i);
  return match?.[1] ?? null;
}

export function serializeOwnerTrip(trip: Trip, exportedAt = Date.now()): string {
  return serializeTrip(ownerTripPayload(trip), exportedAt);
}

export function serializePublishedTrip(trip: Trip, exportedAt = Date.now()): string {
  return serializeTrip(guestView(ownerTripPayload(trip)), exportedAt);
}

/** Owner read/write/delete. The secret is checked against the stored hash and is never saved. */
export async function handleOwnerRequest(request: Request, id: string, store: OwnerStore, now = Date.now()): Promise<Response> {
  if (request.method === "OPTIONS") return reply(204);
  const secret = bearerSecret(request);
  if (request.method === "GET" && !secret) return reply(401, JSON.stringify({ error: "unauthorized" }));
  if (!secret) return reply(401, JSON.stringify({ error: "unauthorized" }));
  const secretHash = await hashOwnerSecret(secret);

  if (request.method === "GET") {
    const row = await store.get(id);
    if (!row) return reply(404, JSON.stringify({ error: "notFound" }));
    if (!(await hashesEqual(row.parts.trip.ownerSecretHash, secretHash))) return reply(403, JSON.stringify({ error: "forbidden" }));
    return reply(200, serializeOwnerTrip(row.trip, row.parts.trip.updatedAt), row.parts.trip.revision);
  }

  const deleting = request.method === "DELETE";
  if (!deleting && request.method !== "PUT") return reply(405, JSON.stringify({ error: "method" }));

  let incoming: Trip | null = null;
  if (!deleting) {
    const length = Number(request.headers.get("content-length") ?? 0);
    if (length > MAX_TRIP_BODY) return reply(413, JSON.stringify({ error: "tooLarge" }));
    const text = await request.text();
    if (text.length > MAX_TRIP_BODY) return reply(413, JSON.stringify({ error: "tooLarge" }));
    const parsed = parseTripJson(text);
    if (!parsed.ok) return reply(400, JSON.stringify({ error: parsed.error }));
    if (parsed.trip.id !== id) return reply(400, JSON.stringify({ error: "idMismatch" }));
    if (parsed.trip.ownerSecretHash && !(await hashesEqual(parsed.trip.ownerSecretHash, secretHash))) {
      return reply(403, JSON.stringify({ error: "forbidden" }));
    }
    incoming = ownerTripPayload({ ...parsed.trip, ownerSecretHash: secretHash });
    if (!tripRefsOk(incoming)) return reply(400, JSON.stringify({ error: "badRefs" }));
  }

  const existing = await store.get(id);
  if (existing && !(await hashesEqual(existing.parts.trip.ownerSecretHash, secretHash))) {
    return reply(403, JSON.stringify({ error: "forbidden" }));
  }
  if (existing?.parts.trip.shareState === "revoked" && !deleting) return reply(410, JSON.stringify({ error: "revoked" }));
  if (deleting && !existing) return reply(404, JSON.stringify({ error: "notFound" }));

  const match = request.headers.get("if-match");
  const none = request.headers.get("if-none-match");
  if (match === null && none === null) return reply(428, JSON.stringify({ error: "preconditionRequired" }));
  if (existing) {
    if (match !== tag(existing.parts.trip.revision) || none !== null) return reply(412, JSON.stringify({ error: "conflict" }));
  } else if (none !== "*" || match !== null) {
    return reply(412, JSON.stringify({ error: "conflict" }));
  }

  if (deleting) {
    const removed = await store.remove(id, secretHash, existing!.parts.trip.revision);
    return removed ? reply(204) : reply(412, JSON.stringify({ error: "conflict" }));
  }

  if (existing && closedTripLocked(existing.trip, incoming!)) {
    return reply(409, JSON.stringify({ error: "closed" }));
  }

  const revision = (existing?.parts.trip.revision ?? 0) + 1;
  const shareState = existing?.parts.trip.shareState ?? "private";
  const parts = partsFromTrip(incoming!, secretHash, revision, shareState, now);
  const saved = await store.commit(parts, existing?.parts.trip.revision ?? 0);
  if (!saved) return reply(412, JSON.stringify({ error: "conflict" }));
  return reply(existing ? 200 : 201, serializeOwnerTrip(incoming!, now), revision);
}

export async function publishedGuestBody(store: OwnerStore, id: string, now = Date.now()): Promise<{ body: string; revision: number; hash: string } | "revoked" | null> {
  const row = await store.get(id);
  if (!row) return null;
  if (row.parts.trip.shareState === "revoked") return "revoked";
  if (row.parts.trip.shareState !== "published") return null;
  return { body: serializePublishedTrip(row.trip, now), revision: row.parts.trip.revision, hash: row.parts.trip.ownerSecretHash };
}

export { ownerTripSignature };
