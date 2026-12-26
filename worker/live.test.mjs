import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { Miniflare } from "miniflare";
import { hashOwnerSecret } from "../src/lib/access.ts";
import { serializeTrip } from "../src/lib/trip-json.ts";
import { newTrip } from "../src/lib/trip-ops.ts";

async function localWorker(t, notifications = true, legacyId) {
  const output = ".cloudflare/output/v1/workers/default";
  const config = JSON.parse(await readFile(`${output}/worker.config.json`, "utf8"));
  const contents = await readFile(`${output}/bundle/index.js`, "utf8");
  config.manifest = { mainModule: "index.js", modules: { "index.js": { type: "esm", contents } } };
  config.env.DB = { type: "d1", name: "local-test" };
  if (!notifications) delete config.exports.TripLive;
  const mf = new Miniflare({ cf: false, workers: [{ config }] });
  t.after(() => mf.dispose());
  const { DB } = await mf.getBindings();
  await DB.prepare(await readFile("migrations/0001_trips.sql", "utf8")).run();
  if (legacyId) {
    const body = serializeTrip(newTrip({ name: "Legacy" }, legacyId, 1));
    await DB.prepare("INSERT INTO trips (id, owner_secret_hash, body, updated_at) VALUES (?, ?, ?, ?)")
      .bind(legacyId, await hashOwnerSecret("test-owner"), body, 1).run();
  }
  await DB.exec(await readFile("migrations/0002_trip_revisions.sql", "utf8"));
  for (const sql of (await readFile("migrations/0004_owner_trips.sql", "utf8")).split(";")) if (sql.trim()) await DB.prepare(sql).run();
  return mf;
}

const url = (id) => `https://local.test/api/trips/${id}`;
const connect = (mf, id) => mf.dispatchFetch(`${url(id)}/live`, { headers: { Upgrade: "websocket" } });
const tag = revision => `"${revision}"`;
const publish = (mf, id, name, revision = 0, secret = "test-owner") => mf.dispatchFetch(url(id), {
  method: "PUT",
  headers: {
    authorization: `Bearer ${secret}`,
    ...(revision ? { "if-match": tag(revision) } : { "if-none-match": "*" }),
  },
  body: serializeTrip(newTrip({ name }, id, 1)),
});

test("live is receive-only, scoped to existing trips and signals committed changes only", { timeout: 30000 }, async (t) => {
  const mf = await localWorker(t);
  const id = crypto.randomUUID();
  const other = crypto.randomUUID();
  assert.equal((await connect(mf, id)).status, 404);
  assert.equal((await mf.dispatchFetch(`${url(id)}/live`)).status, 426);
  assert.equal((await mf.dispatchFetch(`${url(id)}/live`, { method: "PUT" })).status, 405);
  assert.equal((await publish(mf, id, "First")).status, 201);
  assert.equal((await publish(mf, other, "Other")).status, 201);

  const guests = await Promise.all([id, id, other].map(async (trip) => {
    const res = await connect(mf, trip);
    assert.equal(res.status, 101);
    const socket = res.webSocket;
    const messages = [];
    const received = new Promise((resolve) => socket.addEventListener("message", ({ data }) => {
      messages.push(data);
      resolve();
    }));
    socket.accept();
    return { socket, received, messages };
  }));
  try {
    assert.equal((await publish(mf, id, "Rejected", 1, "wrong")).status, 403);
    assert.equal((await mf.dispatchFetch(url(id))).status, 200);
    assert.equal((await publish(mf, id, "Updated", 1)).status, 200);
    await Promise.all([guests[0].received, guests[1].received]);
    assert.deepEqual(guests.map((guest) => guest.messages), [["changed"], ["changed"], []]);
    assert.equal((await (await mf.dispatchFetch(url(id))).json()).trip.name, "Updated");
    const { socket } = guests[0];
    const closed = new Promise((resolve) => socket.addEventListener("close", resolve));
    socket.send("changed");
    assert.equal((await closed).code, 1008);
    assert.deepEqual(guests[1].messages, ["changed"]);
    const revoked = new Promise((resolve) => guests[1].socket.addEventListener("close", resolve));
    assert.equal((await revoke(mf, id, 2)).status, 204);
    assert.equal((await revoked).code, 4001);
    assert.deepEqual(guests[1].messages, ["changed", "changed"]);
    assert.deepEqual(guests[2].messages, []);
    assert.equal((await connect(mf, id)).status, 410);
  } finally {
    for (const { socket } of guests) socket.close();
  }
});

test("unavailable notification namespace does not fail a publish", async (t) => {
  const mf = await localWorker(t, false);
  const id = crypto.randomUUID();
  assert.equal((await publish(mf, id, "Saved")).status, 201);
  assert.equal((await (await mf.dispatchFetch(url(id))).json()).trip.name, "Saved");
});

const revoke = (mf, id, revision, secret = "test-owner") => mf.dispatchFetch(url(id), {
  method: "DELETE",
  headers: { authorization: `Bearer ${secret}`, "if-match": tag(revision) },
});

test("D1 permits one winner per revision and keeps an empty tombstone", async (t) => {
  const mf = await localWorker(t);
  const id = crypto.randomUUID();
  const names = ["First phone", "Second phone"];
  for (const revision of [0, 1]) {
    const writes = await Promise.all(names.map(name => publish(mf, id, name, revision)));
    const status = revision ? 200 : 201;
    assert.deepEqual(writes.map(r => r.status).sort(), [status, 412]);
    const winner = writes.findIndex(r => r.status === status);
    const read = await mf.dispatchFetch(url(id));
    assert.equal(read.headers.get("etag"), tag(revision + 1));
    assert.equal(writes[winner].headers.get("etag"), read.headers.get("etag"));
    assert.equal((await read.json()).trip.name, names[winner]);
  }
  assert.equal((await revoke(mf, id, 2, "wrong")).status, 403);
  assert.equal((await revoke(mf, id, 1)).status, 412);
  assert.equal((await revoke(mf, id, 2)).status, 204);
  assert.equal((await publish(mf, id, "Retry")).status, 410);
  assert.equal((await publish(mf, id, "Stale phone", 2)).status, 410);
  assert.equal((await mf.dispatchFetch(url(id))).status, 410);
  const { DB } = await mf.getBindings();
  assert.deepEqual(await DB.prepare("SELECT revision, revoked, body FROM trips WHERE id = ?").bind(id).first(),
    { revision: 3, revoked: 1, body: "" });
});

test("migrated shares start at revision one and a racing revoke and update cannot both win", async (t) => {
  const id = crypto.randomUUID();
  const mf = await localWorker(t, true, id);
  const read = await mf.dispatchFetch(url(id));
  assert.equal(read.headers.get("etag"), tag(1));
  assert.equal((await read.json()).trip.name, "Legacy");
  assert.equal((await publish(mf, id, "Retry")).status, 412);
  const [write, remove] = await Promise.all([publish(mf, id, "New", 1), revoke(mf, id, 1)]);
  const current = await mf.dispatchFetch(url(id));
  if (remove.status === 204) {
    assert.ok([410, 412].includes(write.status));
    assert.equal(current.status, 410);
  } else {
    assert.equal(remove.status, 412);
    assert.equal(write.status, 200);
    assert.equal(current.headers.get("etag"), tag(2));
    assert.equal((await current.json()).trip.name, "New");
  }
});
