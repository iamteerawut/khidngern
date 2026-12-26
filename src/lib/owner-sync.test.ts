import assert from "node:assert/strict";
import { test } from "node:test";
import { sameOwnerTrip } from "./owner-remote.ts";
import { newTrip } from "./trip-ops.ts";

test("owner copies that differ only by the local secret count as the same trip", () => {
  const trip = newTrip({ name: "Harbor" }, "t1", 1, { ownerSecret: "secret", ownerSecretHash: "a".repeat(64) });
  assert.equal(sameOwnerTrip(trip, { ...trip, ownerSecret: undefined }), true);
  assert.equal(sameOwnerTrip(trip, { ...trip, name: "Other" }), false);
});
