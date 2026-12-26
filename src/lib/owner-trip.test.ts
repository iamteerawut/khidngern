import assert from "node:assert/strict";
import { test } from "node:test";
import { calcTrip, settle } from "./calc.ts";
import { hashOwnerSecret } from "./access.ts";
import { partsFromTrip, tripFromParts, tripRefsOk } from "./owner-trip.ts";
import { newTrip, withExpense, withMember, withPayment, withTopup } from "./trip-ops.ts";
import type { Expense } from "./types.ts";

test("a trip round-trips through owner rows and keeps the same settlement", async () => {
  const hash = await hashOwnerSecret("secret");
  let trip = newTrip({ name: "Harbor", currency: "THB", rates: { THB: 1, USD: 35 } }, "t1", 10, {
    ownerSecret: "secret",
    ownerSecretHash: hash,
  });
  trip = withMember(withMember(trip, "a", "Ann"), "b", "Bow");
  trip = {
    ...trip,
    members: trip.members.map((m) => (m.id === "a" ? { ...m, promptPayId: "0812345678", sharePromptPay: true as const } : { ...m, promptPayId: "0899999999" })),
  };
  const expense: Expense = {
    id: "e1",
    name: "Dinner",
    category: "food",
    amount: 90,
    currency: "THB",
    rate: 1,
    thb: 90,
    payer: "a",
    split: ["a", "b"],
    ts: 11,
    splitMode: "shares",
    weights: { a: 1, b: 2 },
  };
  trip = withExpense(trip, expense);
  trip = withTopup(trip, { id: "f1", memberId: "b", amount: 40, ts: 12 });
  trip = withPayment(trip, { id: "p1", from: "b", to: "a", amount: 10, ts: 13 });

  const restored = tripFromParts(partsFromTrip(trip, hash, 1, "private", 20));
  assert.equal(restored.ownerSecret, undefined);
  assert.equal(restored.members[0].promptPayId, "0812345678");
  assert.equal(restored.members[1].promptPayId, "0899999999");
  assert.deepEqual(calcTrip(restored), calcTrip(trip));
  assert.deepEqual(settle(restored.members, calcTrip(restored).net), settle(trip.members, calcTrip(trip).net));
  assert.equal(tripRefsOk(restored), true);
});

test("an expense that names a missing person is rejected", () => {
  const trip = withMember(newTrip({ name: "T" }, "t1", 1), "a", "Ann");
  assert.equal(tripRefsOk({ ...trip, expenses: [{ id: "e", name: "X", category: "food", amount: 1, currency: "THB", rate: 1, thb: 1, payer: "ghost", split: ["a"], ts: 1 }] }), false);
});
