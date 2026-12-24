import assert from "node:assert/strict";
import { test } from "node:test";
import { readSnapshot, publishTrip, revokeTrip, tripSyncPath, tripSyncUrl } from "./remote.ts";
import { serializeGuestTrip } from "./trip-json.ts";
import { newTrip } from "./trip-ops.ts";

test("the sync path is the Worker route", () => {
  assert.equal(tripSyncPath("11111111-1111-4111-8111-111111111111"), "/api/trips/11111111-1111-4111-8111-111111111111");
});

test("an empty origin stays same-origin; a set origin is prefixed", () => {
  assert.equal(tripSyncUrl("t1", ""), "/api/trips/t1");
  assert.equal(tripSyncUrl("t1", "https://sync.example/"), "https://sync.example/api/trips/t1");
});

test("readSnapshot distinguishes current, revoked, mismatched and missing trips", async () => {
  const trip = newTrip({ name: "T" }, "t1", 1, { ownerSecret: "s", ownerSecretHash: "a".repeat(64) });
  const json = await serializeGuestTrip(trip, 42);
  const ok = await readSnapshot("t1", async () => new Response(json, { status: 200, headers: { ETag: '"4"' } }));
  assert.ok(ok && ok !== "revoked");
  assert.equal(ok.revision, '"4"');
  assert.equal(await readSnapshot("other", async () => new Response(json)), null);
  assert.equal(await readSnapshot("t1", async () => new Response(null, { status: 410 })), "revoked");
  assert.deepEqual([ok?.trip.name, ok?.publishedAt], ["T", 42]);
  assert.equal(await readSnapshot("t1", async () => new Response("no", { status: 404 })), null);
});

test("publishTrip sends the owner secret and fails without one", async () => {
  const trip = newTrip({ name: "T" }, "t1", 1, { ownerSecret: "secret", ownerSecretHash: "a".repeat(64) });
  let seen = "";
  const result = await publishTrip(trip, undefined, async (url, init) => {
    seen = new Headers(init?.headers).get("authorization") ?? "";
    assert.equal(String(url), "/api/trips/t1");
    assert.equal(new Headers(init?.headers).get("if-none-match"), "*");
    return new Response("{}", { status: 201, headers: { etag: '"1"' } });
  });
  assert.deepEqual(result, { status: "ok", revision: '"1"' });
  assert.equal(seen, "Bearer secret");
  assert.deepEqual(await publishTrip(newTrip({ name: "T" }, "t1", 1)), { status: "unauthorized" });
});

test("stale writes and deletes never retry unconditionally", async () => {
  const trip = newTrip({ name: "T" }, "t1", 1, { ownerSecret: "s", ownerSecretHash: "a".repeat(64) });
  const calls: string[] = [];
  const stale: typeof fetch = async (_, init) => {
    const headers = new Headers(init?.headers);
    assert.equal(headers.get("if-match"), '"3"');
    assert.equal(headers.get("authorization"), "Bearer s");
    calls.push(init!.method!);
    return new Response(null, { status: 412 });
  };
  assert.equal((await publishTrip(trip, '"3"', stale)).status, "conflict");
  assert.equal((await revokeTrip(trip, '"3"', stale)).status, "conflict");
  assert.deepEqual(calls, ["PUT", "DELETE"]);
  assert.equal((await publishTrip(trip, '"3"', async () => new Response(null, { status: 410 }))).status, "revoked");
});
