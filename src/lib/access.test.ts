import assert from "node:assert/strict";
import { test } from "node:test";
import { claimOwner, guestView, hashOwnerSecret, isOwner, keepLocalOwnerSecret, migrateTripAccess } from "./access.ts";
import { newTrip, withMember, withPromptPayId, withPromptPayShared } from "./trip-ops.ts";

const owned = () =>
  withPromptPayId(
    withMember(newTrip({ name: "T" }, "t1", 1, { ownerSecret: "secret-aaa", ownerSecretHash: "hash-aaa" }), "a", "Bow"),
    "a",
    "0812345678",
  );

test("a trip is owned only when this device holds the owner secret", () => {
  assert.equal(isOwner(owned()), true);
  assert.equal(isOwner(newTrip({ name: "T" }, "t1", 1)), false);
  assert.equal(isOwner(guestView(owned())), false);
});

test("the guest view drops the secret and PromptPay ids but keeps the hash", () => {
  const guest = guestView(owned());
  assert.equal(guest.ownerSecret, undefined);
  assert.equal(guest.ownerSecretHash, "hash-aaa");
  assert.equal(guest.members[0].promptPayId, undefined);
  assert.equal(owned().members[0].promptPayId, "0812345678", "the owner's trip is untouched");
});

test("the guest view keeps a PromptPay id only for someone whose sharing is on", () => {
  const shared = withPromptPayShared(owned(), "a", true);
  assert.equal(guestView(shared).members[0].promptPayId, "0812345678");
  assert.equal(guestView(withPromptPayShared(shared, "a", false)).members[0].promptPayId, undefined);
  assert.equal(guestView(withPromptPayId(shared, "a", "0898765432")).members[0].promptPayId, undefined, "a new number needs turning on again");
  assert.equal(guestView(withPromptPayId(shared, "a", "0812345678")).members[0].promptPayId, "0812345678", "saving the same number keeps it");
});

test("hashOwnerSecret is SHA-256 hex", async () => {
  assert.equal(await hashOwnerSecret("test"), "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08");
});

test("claimOwner unlocks a guest trip only with the secret that matches the hash", async () => {
  const secret = "secret-aaa";
  const hash = await hashOwnerSecret(secret);
  const guest = guestView(newTrip({ name: "T" }, "t1", 1, { ownerSecret: secret, ownerSecretHash: hash }));
  assert.equal(await claimOwner(guest, "nope"), null);
  const claimed = await claimOwner(guest, secret);
  assert.ok(claimed);
  assert.equal(claimed!.ownerSecret, secret);
  assert.equal(isOwner(claimed!), true);
});

test("old trips on this phone get an owner secret; guest copies are left alone", () => {
  const local = migrateTripAccess(newTrip({ name: "Old" }, "old", 1), () => "new-secret");
  assert.equal(local.ownerSecret, "new-secret");
  const guest = migrateTripAccess(guestView(owned()), () => "should-not-run");
  assert.equal(guest.ownerSecret, undefined);
  assert.equal(guest.ownerSecretHash, "hash-aaa");
});

test("importing a guest copy over an owned trip keeps the local secret when the hash matches", () => {
  const current = owned();
  const incoming = guestView(current);
  const merged = keepLocalOwnerSecret(current, incoming);
  assert.equal(merged.ownerSecret, "secret-aaa");
  assert.equal(merged.members[0].promptPayId, undefined, "the file's data still wins");
});
