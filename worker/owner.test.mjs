import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { Miniflare } from "miniflare";
import { hashOwnerSecret } from "../src/lib/access.ts";
import { serializeOwnerTrip } from "../src/lib/owner-api.ts";
import { serializeTrip } from "../src/lib/trip-json.ts";
import { newTrip, withMember, withPromptPayId, withPromptPayShared } from "../src/lib/trip-ops.ts";

async function localWorker(t) {
  const output = ".cloudflare/output/v1/workers/default";
  const config = JSON.parse(await readFile(`${output}/worker.config.json`, "utf8"));
  const contents = await readFile(`${output}/bundle/index.js`, "utf8");
  config.manifest = { mainModule: "index.js", modules: { "index.js": { type: "esm", contents } } };
  config.env.DB = { type: "d1", name: "local-owner" };
  const mf = new Miniflare({ cf: false, workers: [{ config }] });
  t.after(() => mf.dispose());
  const { DB } = await mf.getBindings();
  await DB.prepare(await readFile("migrations/0001_trips.sql", "utf8")).run();
  await DB.exec(await readFile("migrations/0002_trip_revisions.sql", "utf8"));
  for (const sql of (await readFile("migrations/0004_owner_trips.sql", "utf8")).split(";")) if (sql.trim()) await DB.prepare(sql).run();
  return mf;
}

const ownerUrl = (id) => `https://local.test/api/owner/trips/${id}`;
const guestUrl = (id) => `https://local.test/api/trips/${id}`;

async function sample(id) {
  const hash = await hashOwnerSecret("owner-secret");
  let trip = newTrip({ name: "Harbor" }, id, 1, { ownerSecret: "owner-secret", ownerSecretHash: hash });
  trip = withPromptPayId(withMember(trip, "a", "Ann"), "a", "0812345678");
  return trip;
}

test("owner D1 stores PromptPay, hides it from guests until share, and rejects a missing secret", { timeout: 30000 }, async (t) => {
  const mf = await localWorker(t);
  const id = crypto.randomUUID();
  const trip = await sample(id);
  const created = await mf.dispatchFetch(ownerUrl(id), {
    method: "PUT",
    headers: { authorization: "Bearer owner-secret", "if-none-match": "*", "content-type": "application/json" },
    body: serializeOwnerTrip(trip),
  });
  assert.equal(created.status, 201);
  assert.equal((await mf.dispatchFetch(ownerUrl(id))).status, 401);
  assert.equal((await mf.dispatchFetch(guestUrl(id))).status, 404);

  const ownerRead = await mf.dispatchFetch(ownerUrl(id), { headers: { authorization: "Bearer owner-secret" } });
  const ownerTrip = (await ownerRead.json()).trip;
  assert.equal(ownerTrip.members[0].promptPayId, "0812345678");
  assert.equal(ownerTrip.ownerSecret, undefined);

  const { DB } = await mf.getBindings();
  const stored = await DB.prepare("SELECT prompt_pay_id FROM members WHERE trip_id = ?").bind(id).first();
  assert.equal(stored.prompt_pay_id, "0812345678");
  const secretCol = await DB.prepare("SELECT owner_secret_hash FROM owner_trips WHERE id = ?").bind(id).first();
  assert.equal(secretCol.owner_secret_hash, await hashOwnerSecret("owner-secret"));

  assert.equal((await mf.dispatchFetch(guestUrl(id), {
    method: "PUT",
    headers: { authorization: "Bearer owner-secret", "if-none-match": "*", "content-type": "application/json" },
    body: serializeTrip(trip),
  })).status, 201);
  const guest = (await (await mf.dispatchFetch(guestUrl(id))).json()).trip;
  assert.equal(guest.members[0].promptPayId, undefined);
  assert.equal(guest.ownerSecret, undefined);

  const shared = withPromptPayShared(trip, "a", true);
  assert.equal((await mf.dispatchFetch(ownerUrl(id), {
    method: "PUT",
    headers: { authorization: "Bearer owner-secret", "if-match": '"1"', "content-type": "application/json" },
    body: serializeOwnerTrip(shared),
  })).status, 200);
  const sharedGuest = (await (await mf.dispatchFetch(guestUrl(id))).json()).trip;
  assert.equal(sharedGuest.members[0].promptPayId, "0812345678");
  assert.equal((await mf.dispatchFetch(ownerUrl(id), {
    method: "PUT",
    headers: { authorization: "Bearer owner-secret", "if-match": '"1"', "content-type": "application/json" },
    body: serializeOwnerTrip({ ...shared, name: "Stale" }),
  })).status, 412);
  assert.equal((await mf.dispatchFetch(ownerUrl(id), {
    method: "DELETE",
    headers: { authorization: "Bearer owner-secret", "if-match": '"2"' },
  })).status, 204);
  assert.equal((await mf.dispatchFetch(guestUrl(id))).status, 410);
  assert.equal((await mf.dispatchFetch(ownerUrl(id), { headers: { authorization: "Bearer owner-secret" } })).status, 404);
});
