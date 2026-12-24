import assert from "node:assert/strict";
import { test } from "node:test";
import { hashOwnerSecret, newOwnerAccess } from "./access.ts";
import { backupTrip, deleteBackup, restoreTrip } from "./cloud-backup.ts";
import { MAX_PLAINTEXT, readSnapshot } from "./cloud-backup-wire.ts";
import { newTrip, withMember, withPromptPayId } from "./trip-ops.ts";

test("one-off encrypted snapshot: only ID and bearer travel, restores are independent owned trips", async () => {
  const trip = withPromptPayId(withMember(newTrip({ name: "ปาย" }, crypto.randomUUID(), 100, await newOwnerAccess()), "m", "Ann"), "m", "0001234567");
  const requests: Request[] = [];
  let body: ArrayBuffer = new ArrayBuffer(0);
  const send: typeof fetch = async (url, init) => {
    const req = new Request(new URL(String(url), "https://local.test"), init);
    requests.push(req);
    if (req.method === "PUT") {
      body = await req.arrayBuffer();
      return new Response(null, { status: 201 });
    }
    return req.method === "DELETE" ? new Response(null, { status: 204 }) : new Response(body);
  };
  const code = await backupTrip(trip, send);
  const [, id, token, key] = code.split(".");
  assert.notEqual(id, trip.id);
  assert.notEqual(token, key.slice(1));
  assert.equal(requests.length, 1);
  const raw = new TextDecoder().decode(body);
  for (const secret of [trip.name, trip.ownerSecret!, "0001234567", key.slice(1)]) assert.ok(!raw.includes(secret));
  const restored = await restoreTrip(code, send);
  assert.equal(restored.name, trip.name);
  assert.deepEqual(restored.members, trip.members);
  assert.notEqual(restored.id, trip.id);
  assert.notEqual(restored.ownerSecret, trip.ownerSecret);
  assert.equal(restored.ownerSecretHash, await hashOwnerSecret(restored.ownerSecret!));
  assert.notEqual((await restoreTrip(code, send)).id, restored.id);
  new Uint8Array(body)[12] ^= 1;
  await assert.rejects(restoreTrip(code, send));
  await deleteBackup(code, send);
  assert.deepEqual(requests.map((r) => r.method), ["PUT", "GET", "GET", "GET", "DELETE"]);
  for (const req of requests) {
    const url = new URL(req.url);
    assert.equal(url.pathname + url.search + url.hash, "/api/backups/" + id);
    assert.equal(req.headers.get("authorization"), "Bearer " + token);
    assert.equal(req.redirect, "error");
    assert.equal(req.credentials, "omit");
  }
});

test("invalid input, guest trips and large UTF-8 backups never reach the network", async () => {
  let calls = 0;
  const send: typeof fetch = async () => { calls++; return new Response(null); };
  const trip = newTrip({ name: "test" }, "id", 1);
  await assert.rejects(backupTrip(trip, send));
  await assert.rejects(backupTrip({ ...trip, ownerSecret: "test", name: "ก".repeat(180_000) }, send), RangeError);
  await assert.rejects(restoreTrip("https://example.org", send));
  await assert.rejects(deleteBackup("invalid", send));
  assert.equal(calls, 0);
  await assert.rejects(readSnapshot(new Response(new Uint8Array(MAX_PLAINTEXT + 29))), RangeError);
});
