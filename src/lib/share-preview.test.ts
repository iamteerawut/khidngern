import assert from "node:assert/strict";
import { test } from "node:test";
import { sharePreview } from "./share-preview.ts";
import { serializeGuestTrip } from "./trip-json.ts";
import { newTrip, withMember } from "./trip-ops.ts";

test("a shared trip preview uses the trip name", async () => {
  const trip = withMember(newTrip({ name: "Harbor weekend" }, "t1", 1, { ownerSecret: "s", ownerSecretHash: "a".repeat(64) }), "a", "Bow");
  const preview = await sharePreview("t1", async () => new Response(await serializeGuestTrip(trip), { status: 200 }));
  assert.deepEqual(preview, { title: "Harbor weekend · Khidngern", description: "View-only trip · Harbor weekend" });
});

test("a missing or revoked share keeps the generic app title", async () => {
  assert.equal(await sharePreview("t1", async () => new Response(null, { status: 404 })), null);
  assert.equal(await sharePreview("t1", async () => new Response(null, { status: 410 })), null);
});
