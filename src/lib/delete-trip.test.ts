import assert from "node:assert/strict";
import { test } from "node:test";
import { deleteOwnedTrip } from "./delete-trip.ts";
import { newTrip } from "./trip-ops.ts";

const trip = newTrip({ name: "Harbor" }, "t1", 1, { ownerSecret: "s", ownerSecretHash: "a".repeat(64) });

test("an unshared trip is deleted without contacting the server", async () => {
  let revoked = 0;
  const result = await deleteOwnedTrip(trip, undefined, async () => {
    revoked++;
    return true;
  });
  assert.equal(result, "deleted");
  assert.equal(revoked, 0);
});

test("a shared trip is revoked before it is deleted", async () => {
  const calls: string[] = [];
  const result = await deleteOwnedTrip(trip, { sent: "sig", revision: '"3"' }, async (owned, revision) => {
    calls.push(owned.id + " " + revision);
    return true;
  });
  assert.equal(result, "deleted");
  assert.deepEqual(calls, ['t1 "3"']);
});

test("a failed revoke leaves the trip in place", async () => {
  const result = await deleteOwnedTrip(trip, { sent: "sig", revision: '"3"' }, async () => false);
  assert.equal(result, "revoke-failed");
});

test("an already revoked share is deleted locally", async () => {
  let revoked = 0;
  const result = await deleteOwnedTrip(trip, { sent: "sig", revoked: true }, async () => {
    revoked++;
    return true;
  });
  assert.equal(result, "deleted");
  assert.equal(revoked, 0);
});
