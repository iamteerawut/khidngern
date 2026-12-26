import { guestView, hashOwnerSecret } from "./access.ts";
import { bearerSecret, hashesEqual, reply, revisionGate } from "./http.ts";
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

const revoked = () => reply(410, JSON.stringify({ error: "revoked" }));
const conflict = () => reply(412, JSON.stringify({ error: "conflict" }));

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

  const gate = revisionGate(request.headers, existing?.revision);
  if (gate !== "ok") return reply(gate, JSON.stringify({ error: gate === 428 ? "preconditionRequired" : "conflict" }));

  const revision = (existing?.revision ?? 0) + 1;
  const saved = await store.commit(id, { ownerSecretHash: secretHash, body, updatedAt: now, revision, revoked: deleting });
  if (!saved) return conflict();
  return deleting ? reply(204) : reply(existing ? 200 : 201, body, revision);
}
