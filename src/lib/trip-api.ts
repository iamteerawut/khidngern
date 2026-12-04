import { guestView, hashOwnerSecret } from "./access.ts";
import { parseTripJson, serializeTrip } from "./trip-json.ts";

export const MAX_TRIP_BODY = 512_000;

export type StoredTrip = { ownerSecretHash: string; body: string; updatedAt: number };

export interface TripStore {
  get: (id: string) => Promise<StoredTrip | null>;
  put: (id: string, row: StoredTrip) => Promise<void>;
}

export function memoryTripStore(init: Record<string, StoredTrip> = {}): TripStore {
  const data = new Map(Object.entries(init));
  return {
    get: async (id) => data.get(id) ?? null,
    put: async (id, row) => {
      data.set(id, row);
    },
  };
}

const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, PUT, OPTIONS",
  "access-control-allow-headers": "authorization, content-type",
};

const jsonHeaders = { ...cors, "content-type": "application/json; charset=utf-8" };

const reply = (status: number, body?: string) =>
  new Response(body ?? null, { status, headers: body ? jsonHeaders : cors });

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

/** GET is the view-only trip. PUT replaces it when the Bearer token hashes to the owner hash. */
export async function handleTripRequest(request: Request, id: string, store: TripStore, now = Date.now()): Promise<Response> {
  if (request.method === "OPTIONS") return reply(204);
  if (request.method === "GET") {
    const row = await store.get(id);
    if (!row) return reply(404, JSON.stringify({ error: "notFound" }));
    return reply(200, row.body);
  }
  if (request.method !== "PUT") return reply(405, JSON.stringify({ error: "method" }));

  const secret = bearerSecret(request);
  if (!secret) return reply(401, JSON.stringify({ error: "unauthorized" }));

  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_TRIP_BODY) return reply(413, JSON.stringify({ error: "tooLarge" }));
  const text = await request.text();
  if (text.length > MAX_TRIP_BODY) return reply(413, JSON.stringify({ error: "tooLarge" }));

  const parsed = parseTripJson(text);
  if (!parsed.ok) return reply(400, JSON.stringify({ error: parsed.error }));
  if (parsed.trip.id !== id) return reply(400, JSON.stringify({ error: "idMismatch" }));

  const secretHash = await hashOwnerSecret(secret);
  if (parsed.trip.ownerSecretHash && !(await hashesEqual(parsed.trip.ownerSecretHash, secretHash))) {
    return reply(403, JSON.stringify({ error: "forbidden" }));
  }

  const existing = await store.get(id);
  if (existing && !(await hashesEqual(existing.ownerSecretHash, secretHash))) {
    return reply(403, JSON.stringify({ error: "forbidden" }));
  }

  const body = serializeTrip(guestView({ ...parsed.trip, ownerSecretHash: secretHash }), now);
  await store.put(id, { ownerSecretHash: secretHash, body, updatedAt: now });
  return reply(existing ? 200 : 201, body);
}
