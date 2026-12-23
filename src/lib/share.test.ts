import assert from "node:assert/strict";
import { test } from "node:test";
import { guestView } from "./access.ts";
import { publishIfChanged, shareSignature } from "./share.ts";
import { parseTripJson, serializeTrip } from "./trip-json.ts";
import { newTrip, renamedMember, withMember, withPromptPayId, withPromptPayShared } from "./trip-ops.ts";

const trip = withPromptPayId(
  withMember(newTrip({ name: "T" }, "t1", 1, { ownerSecret: "s", ownerSecretHash: "a".repeat(64) }), "a", "Bow"),
  "a",
  "0812345678",
);
const ok = async () => "ok" as const;
const offline = async () => "error" as const;
const never = async () => assert.fail("should not publish");

test("a trip that was never sent is not published", async () => {
  assert.equal(await publishIfChanged(trip, undefined, never), null);
});

test("a shared trip is published when friends would see a change, and only then", async () => {
  const sent = await shareSignature(trip);
  assert.equal(await publishIfChanged(trip, { sent }, never), null);
  assert.equal(await publishIfChanged(withPromptPayId(trip, "a", "0898765432"), { sent }, never), null, "a hidden id is not part of the copy");
  const renamed = renamedMember(trip, "a", "Ink");
  assert.deepEqual(await publishIfChanged(renamed, { sent }, ok), { sent: await shareSignature(renamed) });
  assert.notEqual(await shareSignature(withPromptPayShared(trip, "a", true)), sent);
});

test("a failed publish is retried, even if the change was then undone", async () => {
  const sent = await shareSignature(trip);
  const failed = await publishIfChanged(renamedMember(trip, "a", "Ink"), { sent }, offline);
  assert.deepEqual(failed, { sent, failed: true });
  assert.deepEqual(await publishIfChanged(trip, failed!, ok), { sent });
});

test("a view-only copy never publishes", async () => {
  assert.equal(await publishIfChanged(guestView(trip), { sent: "old" }, never), null);
});

test("PromptPay sharing survives a backup round trip", () => {
  const parsed = parseTripJson(serializeTrip(withPromptPayShared(trip, "a", true)));
  assert.ok(parsed.ok);
  assert.equal(parsed.ok && parsed.trip.members[0].sharePromptPay, true);
});
