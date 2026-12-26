import { cleanupBackups, handleBackup } from "./backup.ts";
import { d1OwnerStore } from "./owner-d1.ts";
import { DurableObject } from "cloudflare:workers";
import { publishedGuestBody, handleOwnerRequest, serializePublishedTrip } from "../src/lib/owner-api.ts";
import { handleTripRequest, type TripStore } from "../src/lib/trip-api.ts";
import { hashOwnerSecret } from "../src/lib/access.ts";

const TRIP = /^\/api\/trips\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(\/live)?$/i;
const OWNER = /^\/api\/owner\/trips\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

export class TripLive extends DurableObject<Env> {
  private revoked = false;

  async fetch(request: Request) {
    const id = new URL(request.url).pathname.match(TRIP)?.[1];
    if (!id) return new Response(null, { status: 404 });
    const owner = await this.env.DB.prepare("SELECT share_state FROM owner_trips WHERE id = ?").bind(id).first<{ share_state: string }>();
    if (owner?.share_state === "revoked") return new Response(null, { status: 410 });
    const row = await this.env.DB.prepare("SELECT revoked FROM trips WHERE id = ?").bind(id).first<{ revoked: number }>();
    if (!row && owner?.share_state !== "published") return new Response(null, { status: 404 });
    if (row?.revoked || this.revoked) return new Response(null, { status: 410 });
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(socket: WebSocket) {
    socket.close(1008, "View only");
  }

  notify(revoked: boolean) {
    if (revoked) this.revoked = true;
    for (const socket of this.ctx.getWebSockets()) {
      try {
        socket.send("changed");
      } catch {
        // A disconnected guest must not prevent delivery to the others.
      }
      if (revoked) {
        try {
          socket.close(4001, "Revoked");
        } catch {
          // Already disconnected.
        }
      }
    }
  }
}

function liveStub(env: Env, ctx: ExecutionContext, id: string) {
  const binding = (env as Env & { TRIP_LIVE?: { getByName: (name: string) => { fetch: (request: Request) => Promise<Response>; notify: (revoked: boolean) => Promise<void> } } }).TRIP_LIVE;
  if (binding) return binding.getByName(id);
  return ctx.exports.TripLive.getByName(id);
}

async function notifyGuests(env: Env, ctx: ExecutionContext, id: string, revoked: boolean) {
  try {
    await liveStub(env, ctx, id).notify(revoked);
  } catch {
    console.warn("Trip notification failed");
  }
}

function d1Store(db: D1Database): TripStore {
  return {
    async get(id) {
      const row = await db
        .prepare("SELECT owner_secret_hash, body, updated_at, revision, revoked FROM trips WHERE id = ?")
        .bind(id)
        .first<{ owner_secret_hash: string; body: string; updated_at: number; revision: number; revoked: number }>();
      if (!row) return null;
      return {
        ownerSecretHash: row.owner_secret_hash,
        body: row.body,
        updatedAt: row.updated_at,
        revision: row.revision,
        revoked: Boolean(row.revoked),
      };
    },
    async commit(id, row) {
      const statement = row.revision === 1
        ? db.prepare(
            "INSERT INTO trips (id, owner_secret_hash, body, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO NOTHING",
          ).bind(id, row.ownerSecretHash, row.body, row.updatedAt)
        : db.prepare(
            `UPDATE trips SET body = ?, updated_at = ?, revoked = ?, revision = revision + 1
             WHERE id = ? AND owner_secret_hash = ? AND revision = ? AND revoked = 0`,
          ).bind(row.body, row.updatedAt, Number(row.revoked), id, row.ownerSecretHash, row.revision - 1);
      const result = await statement.run();
      return result.meta.changes === 1;
    },
  };
}

async function guestGet(id: string, env: Env, store: TripStore): Promise<Response> {
  const published = await publishedGuestBody(d1OwnerStore(env.DB), id);
  if (published === "revoked") {
    return new Response(JSON.stringify({ error: "revoked" }), {
      status: 410,
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store, no-transform", "access-control-allow-origin": "*" },
    });
  }
  if (published) {
    const guest = await store.get(id);
    const revision = guest && !guest.revoked ? guest.revision : published.revision;
    return new Response(published.body, {
      status: 200,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store, no-transform",
        "access-control-allow-origin": "*",
        "access-control-expose-headers": "ETag",
        ETag: `"${revision}"`,
      },
    });
  }
  return handleTripRequest(new Request(`https://local/api/trips/${id}`), id, store);
}

async function refreshPublishedGuest(env: Env, id: string, now: number) {
  const owner = d1OwnerStore(env.DB);
  const row = await owner.get(id);
  if (!row || row.parts.trip.shareState !== "published") return;
  const body = serializePublishedTrip(row.trip, now);
  const guest = d1Store(env.DB);
  const existing = await guest.get(id);
  if (!existing) {
    await guest.commit(id, { ownerSecretHash: row.parts.trip.ownerSecretHash, body, updatedAt: now, revision: 1, revoked: false });
    return;
  }
  if (existing.revoked) return;
  await guest.commit(id, {
    ownerSecretHash: existing.ownerSecretHash,
    body,
    updatedAt: now,
    revision: existing.revision + 1,
    revoked: false,
  });
}

export async function handleApiRequest(request: Request, env: Env, ctx: ExecutionContext): Promise<Response | null> {
  const path = new URL(request.url).pathname;
  const backup = path.startsWith("/api/backups/");
  const ownerMatch = path.match(OWNER);
  const tripMatch = path.match(TRIP);
  if (!backup && !ownerMatch && !tripMatch) return null;

  const write = request.method === "PUT" || request.method === "DELETE";
  if (write || (backup && request.method === "GET")) {
    const limiter = backup ? env.BACKUPS : env.WRITES;
    const key = request.headers.get("CF-Connecting-IP") ?? "local";
    if (limiter && !(await limiter.limit({ key })).success) {
      return new Response(null, { status: 429, headers: { "Access-Control-Allow-Origin": "*", "Retry-After": "60" } });
    }
  }
  if (backup) return handleBackup(request, env.DB);

  if (ownerMatch) {
    const id = ownerMatch[1];
    const response = await handleOwnerRequest(request, id, d1OwnerStore(env.DB));
    if (response.ok && request.method === "PUT") {
      const ownerStore = d1OwnerStore(env.DB);
      const owner = await ownerStore.get(id);
      const guest = await d1Store(env.DB).get(id);
      if (owner && guest && !guest.revoked && owner.parts.trip.shareState === "private") {
        await ownerStore.setShareState(id, owner.parts.trip.ownerSecretHash, "published");
      }
      await refreshPublishedGuest(env, id, Date.now());
      const published = await ownerStore.get(id);
      if (published?.parts.trip.shareState === "published") ctx.waitUntil(notifyGuests(env, ctx, id, false));
    }
    if (response.ok && request.method === "DELETE") {
      const secret = request.headers.get("authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1];
      if (secret) {
        const hash = await hashOwnerSecret(secret);
        const guest = d1Store(env.DB);
        const existing = await guest.get(id);
        if (existing && !existing.revoked) {
          await guest.commit(id, { ownerSecretHash: hash, body: "", updatedAt: Date.now(), revision: existing.revision + 1, revoked: true });
        } else if (!existing) {
          await env.DB.prepare("INSERT INTO trips (id, owner_secret_hash, body, updated_at, revision, revoked) VALUES (?, ?, '', ?, 1, 1)").bind(id, hash, Date.now()).run();
        }
      }
      ctx.waitUntil(notifyGuests(env, ctx, id, true));
    }
    return response;
  }

  const [, id, live] = tripMatch!;
  if (live) {
    if (request.method !== "GET") return new Response(null, { status: 405, headers: { Allow: "GET" } });
    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
      return new Response(null, { status: 426, headers: { Upgrade: "websocket" } });
    }
    return liveStub(env, ctx, id).fetch(request);
  }
  const store = d1Store(env.DB);
  if (request.method === "GET") return guestGet(id, env, store);
  const response = await handleTripRequest(request, id, store);
  if (response.ok && (request.method === "PUT" || request.method === "DELETE")) {
    const secret = request.headers.get("authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1];
    if (secret) {
      const hash = await hashOwnerSecret(secret);
      await d1OwnerStore(env.DB).setShareState(id, hash, request.method === "DELETE" ? "revoked" : "published");
    }
    ctx.waitUntil(notifyGuests(env, ctx, id, request.method === "DELETE"));
  }
  return response;
}

const worker = {
  async scheduled(_event: ScheduledController, env: Env) {
    await cleanupBackups(env.DB);
  },

  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    try {
      const handled = await handleApiRequest(request, env, ctx);
      if (handled) return handled;
      return new Response("Not found", { status: 404 });
    } catch (error) {
      const message = error instanceof Error ? error.message : "unknown";
      console.error(JSON.stringify({ message: "trip api failed", error: message }));
      return Response.json({ error: "internal" }, { status: 500 });
    }
  },
};

export default worker;
