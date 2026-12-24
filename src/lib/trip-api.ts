import { guestView, hashOwnerSecret } from "./access.ts";
import { parseTripJson, serializeTrip } from "./trip-json.ts";

export const MAX_TRIP_BODY = 512_000;

export type StoredTrip = { ownerSecretHash: string; body: string; updatedAt: number; revision: number; revoked: boolean };

export interface TripStore {
  get: (id: string) => Promise<StoredTrip | null>;
  /** Atomically insert revision 1 or replace only its live predecessor for the same owner. */
  commit: (id: string, row: StoredTrip) => Promise<boolean>;
}

export function memoryTripStore(init: Record<string, StoredTrip> = {}): TripStore {
  const data = new Map(Object.entries(init));
  return {
    get: async (id) => data.get(id) ?? null,
    commit: async (id, row) => {
      const current = data.get(id);
      if (row.revision !== (current?.revision ?? 0) + 1) return false;
      if (!current && row.revoked) return false;
      if (current && (current.revoked || current.ownerSecretHash !== row.ownerSecretHash)) return false;
      data.set(id, row);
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

const revoked = () => reply(410, JSON.stringify({ error: "revoked" }));
const conflict = () => reply(412, JSON.stringify({ error: "conflict" }));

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

/** Only an owner with the current revision may replace or revoke a published trip. */
export async function handleTripRequest(request: Request, id: string, store: TripStore, now = Date.now()): Promise<Response> {
  if (request.method === "OPTIONS") return reply(204);
  if (request.method === "GET") {
    const row = await store.get(id);
    if (!row) return reply(404, JSON.stringify({ error: "notFound" }));
    return row.revoked ? revoked() : reply(200, row.body, row.revision);
  }
  const deleting = request.method === "DELETE";
  if (!deleting && request.method !== "PUT") return reply(405, JSON.stringify({ error: "method" }));

  const secret = bearerSecret(request);
  if (!secret) return reply(401, JSON.stringify({ error: "unauthorized" }));

  const secretHash = await hashOwnerSecret(secret);
  let body = "";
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
    body = serializeTrip(guestView({ ...parsed.trip, ownerSecretHash: secretHash }), now);
  }

  const existing = await store.get(id);
  if (existing && !(await hashesEqual(existing.ownerSecretHash, secretHash))) {
    return reply(403, JSON.stringify({ error: "forbidden" }));
  }
  if (existing?.revoked) return revoked();
  if (deleting && !existing) return reply(404, JSON.stringify({ error: "notFound" }));

  const match = request.headers.get("if-match");
  const none = request.headers.get("if-none-match");
  if (match === null && none === null) return reply(428, JSON.stringify({ error: "preconditionRequired" }));
  if (existing) {
    if (match !== tag(existing.revision) || none !== null) return conflict();
  } else if (none !== "*" || match !== null) {
    return conflict();
  }

  const revision = (existing?.revision ?? 0) + 1;
  const saved = await store.commit(id, { ownerSecretHash: secretHash, body, updatedAt: now, revision, revoked: deleting });
  if (!saved) return conflict();
  return deleting ? reply(204) : reply(existing ? 200 : 201, body, revision);
}
