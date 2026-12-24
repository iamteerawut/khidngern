import { sha256Hex } from "../src/lib/access.ts";
import { BACKUP_ID, BACKUP_TOKEN, readSnapshot } from "../src/lib/cloud-backup-wire.ts";

const lifetime = 30 * 24 * 60 * 60 * 1000;
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "PUT, GET, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
  "Cache-Control": "no-store",
  "Content-Type": "application/octet-stream",
  "X-Content-Type-Options": "nosniff",
};
const reply = (status: number, body: ArrayBuffer | null = null) => new Response(body, { status, headers });

export async function cleanupBackups(db: D1Database) {
  await db.prepare("DELETE FROM backups WHERE expires_at <= ?").bind(Date.now()).run();
}

export async function handleBackup(request: Request, db: D1Database): Promise<Response> {
  const url = new URL(request.url);
  const id = url.pathname.slice("/api/backups/".length);
  if (url.pathname !== "/api/backups/" + id || !BACKUP_ID.test(id) || url.search) return reply(404);
  const method = request.method;
  if (method === "OPTIONS") return reply(204);
  if (!["PUT", "GET", "DELETE"].includes(method)) return reply(405);
  const token = request.headers.get("Authorization")?.match(/^Bearer (.+)$/i)?.[1];
  if (!token || !BACKUP_TOKEN.test(token)) return reply(401);
  const hash = await sha256Hex(token);
  if (method === "PUT") {
    if (request.headers.get("Content-Type") !== "application/octet-stream") return reply(415);
    let payload;
    try {
      payload = await readSnapshot(request);
    } catch (error) {
      return reply(error instanceof RangeError ? 413 : 400);
    }
    await cleanupBackups(db);
    const result = await db.prepare(
      "INSERT INTO backups (id, token_hash, snapshot, expires_at) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO NOTHING",
    ).bind(id, hash, payload.buffer, Date.now() + lifetime).run();
    return reply(result.meta.changes ? 201 : 409);
  }
  const match = "WHERE id = ? AND token_hash = ? AND expires_at > ?";
  if (method === "DELETE") {
    const result = await db.prepare("DELETE FROM backups " + match).bind(id, hash, Date.now()).run();
    return reply(result.meta.changes ? 204 : 404);
  }
  const row = await db.prepare("SELECT snapshot FROM backups " + match)
    .bind(id, hash, Date.now()).first<{ snapshot: number[] }>();
  return row ? reply(200, new Uint8Array(row.snapshot).buffer) : reply(404);
}
