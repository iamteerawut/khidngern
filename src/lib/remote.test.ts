import assert from "node:assert/strict";
import { test } from "node:test";
import { fetchRemoteTrip, publishTrip, tripSyncPath, tripSyncUrl } from "./remote.ts";
import { serializeGuestTrip } from "./trip-json.ts";
import { newTrip } from "./trip-ops.ts";

test("the sync path is the Worker route", () => {
  assert.equal(tripSyncPath("11111111-1111-4111-8111-111111111111"), "/api/trips/11111111-1111-4111-8111-111111111111");
});

test("an empty origin stays same-origin; a set origin is prefixed", () => {
  assert.equal(tripSyncUrl("t1", ""), "/api/trips/t1");
  assert.equal(tripSyncUrl("t1", "https://sync.example/"), "https://sync.example/api/trips/t1");
});

test("fetchRemoteTrip returns the trip on 200 and null otherwise", async () => {
  const trip = newTrip({ name: "T" }, "t1", 1, { ownerSecret: "s", ownerSecretHash: "a".repeat(64) });
  const json = await serializeGuestTrip(trip, 42);
  const ok = await fetchRemoteTrip("t1", async () => new Response(json, { status: 200 }));
  assert.deepEqual([ok?.trip.name, ok?.publishedAt], ["T", 42]);
  assert.equal(await fetchRemoteTrip("t1", async () => new Response("no", { status: 404 })), null);
});

test("publishTrip sends the owner secret and fails without one", async () => {
  const trip = newTrip({ name: "T" }, "t1", 1, { ownerSecret: "secret", ownerSecretHash: "a".repeat(64) });
  let seen = "";
  const result = await publishTrip(trip, async (url, init) => {
    seen = new Headers(init?.headers).get("authorization") ?? "";
    assert.equal(String(url), "/api/trips/t1");
    return new Response("{}", { status: 201 });
  });
  assert.equal(result, "ok");
  assert.equal(seen, "Bearer secret");
  assert.equal(await publishTrip(newTrip({ name: "T" }, "t1", 1), async () => new Response("no")), "unauthorized");
});
