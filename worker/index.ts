import { handleTripRequest, type StoredTrip, type TripStore } from "../src/lib/trip-api.ts";

type D1Stmt = {
  bind: (...values: unknown[]) => D1Stmt;
  first: <T>() => Promise<T | null>;
  run: () => Promise<unknown>;
};

type Env = { DB: { prepare: (sql: string) => D1Stmt } };

const TRIP = /^\/api\/trips\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

function d1Store(db: Env["DB"]): TripStore {
  return {
    async get(id) {
      const row = await db
        .prepare("SELECT owner_secret_hash, body, updated_at FROM trips WHERE id = ?")
        .bind(id)
        .first<{ owner_secret_hash: string; body: string; updated_at: number }>();
      if (!row) return null;
      return { ownerSecretHash: row.owner_secret_hash, body: row.body, updatedAt: row.updated_at };
    },
    async put(id, row: StoredTrip) {
      await db
        .prepare(
          "INSERT INTO trips (id, owner_secret_hash, body, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET body = excluded.body, updated_at = excluded.updated_at",
        )
        .bind(id, row.ownerSecretHash, row.body, row.updatedAt)
        .run();
    },
  };
}

const worker = {
  async fetch(request: Request, env: Env) {
    const match = new URL(request.url).pathname.match(TRIP);
    if (!match) return new Response("Not found", { status: 404 });
    try {
      return await handleTripRequest(request, match[1], d1Store(env.DB));
    } catch (error) {
      const message = error instanceof Error ? error.message : "unknown";
      console.error(JSON.stringify({ message: "trip api failed", error: message }));
      return Response.json({ error: "internal" }, { status: 500 });
    }
  },
};

export default worker;
