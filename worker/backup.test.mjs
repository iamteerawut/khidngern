import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { Miniflare } from "miniflare";
import { sha256Hex } from "../src/lib/access.ts";
import { MAX_PLAINTEXT } from "../src/lib/cloud-backup-wire.ts";

test("private backup endpoints enforce token, immutability, size, deletion and 30-day expiry", async (t) => {
  const output = ".cloudflare/output/v1/workers/default";
  const config = JSON.parse(await readFile(output + "/worker.config.json", "utf8"));
  const contents = await readFile(output + "/bundle/index.js", "utf8");
  config.manifest = { mainModule: "index.js", modules: { "index.js": { type: "esm", contents } } };
  config.env.DB = { type: "d1", name: "local-backups" };
  const mf = new Miniflare({ cf: false, workers: [{ config }] });
  t.after(() => mf.dispose());
  const { DB } = await mf.getBindings();
  const migration = await readFile("migrations/0003_backups.sql", "utf8");
  for (const sql of migration.split(";")) if (sql.trim()) await DB.prepare(sql).run();
  for (const sql of (await readFile("migrations/0004_owner_trips.sql", "utf8")).split(";")) if (sql.trim()) await DB.prepare(sql).run();

  const id = crypto.randomUUID();
  const token = "a".repeat(64);
  const data = new Uint8Array(MAX_PLAINTEXT + 28);
  data.set([255, 0, 128]);
  const send = (method, auth = token, body, target = id) => mf.dispatchFetch("https://local.test/api/backups/" + target, {
    method, body,
    headers: { "content-type": "application/octet-stream", ...(auth && { authorization: "Bearer " + auth }) },
  });
  assert.equal((await send("OPTIONS", null)).status, 204);
  assert.equal((await send("PUT", token, new Uint8Array(28))).status, 400);
  assert.equal((await send("PUT", token, new Uint8Array(data.length + 1))).status, 413);
  const before = Date.now();
  assert.equal((await send("PUT", token, data)).status, 201);
  const row = await DB.prepare("SELECT token_hash, expires_at FROM backups").first();
  assert.equal(row.token_hash, await sha256Hex(token));
  const created = row.expires_at - 30 * 86400000;
  assert.ok(created >= before && created <= Date.now());
  assert.equal((await send("PUT", token, new Uint8Array(80))).status, 409);
  for (const method of ["GET", "DELETE"]) {
    assert.equal((await send(method, null)).status, 401);
    assert.equal((await send(method, "b".repeat(64))).status, 404);
  }
  const response = await send("GET");
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(new Uint8Array(await response.arrayBuffer()), data);
  assert.equal((await send("DELETE")).status, 204);
  assert.equal((await send("GET")).status, 404);
  assert.equal((await send("PUT", token, data)).status, 201);
  await DB.prepare("UPDATE backups SET expires_at = 1").run();
  assert.equal((await send("GET")).status, 404);
  assert.equal((await send("DELETE")).status, 404);
  assert.equal((await send("PUT", token, data, crypto.randomUUID())).status, 201);
  assert.equal(await DB.prepare("SELECT 1 FROM backups WHERE id = ?").bind(id).first(), null);
  await DB.prepare("UPDATE backups SET expires_at = 1").run();
  await (await mf.getWorker()).scheduled({ cron: "17 4 * * *" });
  assert.equal(await DB.prepare("SELECT 1 FROM backups").first(), null);
  const statuses = [];
  for (let i = 0; i < 16; i++) statuses.push((await send("GET", token)).status);
  assert.ok(statuses.includes(429));
});
