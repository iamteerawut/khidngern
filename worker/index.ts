import { cleanupBackups, handleBackup } from "./backup.ts";
import { DurableObject } from "cloudflare:workers";
import { handleTripRequest, type TripStore } from "../src/lib/trip-api.ts";

const TRIP = /^\/api\/trips\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(\/live)?$/i;

export class TripLive extends DurableObject<Env> {
  private revoked = false;

  async fetch(request: Request) {
    const id = new URL(request.url).pathname.match(TRIP)?.[1];
    if (!id) return new Response(null, { status: 404 });
    const row = await this.env.DB.prepare("SELECT revoked FROM trips WHERE id = ?").bind(id).first<{ revoked: number }>();
    if (!row) return new Response(null, { status: 404 });
    // A revocation notification may have run while the D1 read was in flight.
    if (row.revoked || this.revoked) return new Response(null, { status: 410 });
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

async function notifyGuests(ctx: ExecutionContext, id: string, revoked: boolean) {
  try {
    await ctx.exports.TripLive.getByName(id).notify(revoked);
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
      // The preflight read alone cannot serialize simultaneous publishes or a racing DELETE.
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

const worker = {
  async scheduled(_event: ScheduledController, env: Env) {
    await cleanupBackups(env.DB);
  },

  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    try {
      const path = new URL(request.url).pathname;
      const backup = path.startsWith("/api/backups/");
      const write = request.method === "PUT" || request.method === "DELETE";
      if (write || (backup && request.method === "GET")) {
        const limiter = backup ? env.BACKUPS : env.WRITES;
        const key = request.headers.get("CF-Connecting-IP") ?? "local";
        if (!(await limiter.limit({ key })).success) {
          return new Response(null, { status: 429, headers: { "Access-Control-Allow-Origin": "*", "Retry-After": "60" } });
        }
      }
      if (backup) return await handleBackup(request, env.DB);
      const match = path.match(TRIP);
      if (!match) return new Response("Not found", { status: 404 });
      const [, id, live] = match;
      if (live) {
        if (request.method !== "GET") return new Response(null, { status: 405, headers: { Allow: "GET" } });
        if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
          return new Response(null, { status: 426, headers: { Upgrade: "websocket" } });
        }
        return await ctx.exports.TripLive.getByName(id).fetch(request);
      }
      const response = await handleTripRequest(request, id, d1Store(env.DB));
      if (response.ok && (request.method === "PUT" || request.method === "DELETE")) {
        ctx.waitUntil(notifyGuests(ctx, id, request.method === "DELETE"));
      }
      return response;
    } catch (error) {
      const message = error instanceof Error ? error.message : "unknown";
      console.error(JSON.stringify({ message: "trip api failed", error: message }));
      return Response.json({ error: "internal" }, { status: 500 });
    }
  },
};

export default worker;
