import assert from "node:assert/strict";
import { test } from "node:test";
import { hashOwnerSecret } from "./access.ts";
import { handleOwnerRequest, memoryOwnerStore, serializeOwnerTrip } from "./owner-api.ts";
import { parseTripJson } from "./trip-json.ts";
import { newTrip, withExpense, withMember, withPromptPayId, withPromptPayShared } from "./trip-ops.ts";
import type { Expense, Trip } from "./types.ts";

const ID = "11111111-1111-4111-8111-111111111111";
const SECRET = "owner-secret";

const expense = (): Expense => ({
  id: "e1",
  ts: 1,
  name: "Dinner",
  category: "food",
  amount: 100,
  currency: "THB",
  rate: 1,
  thb: 100,
  payer: "a",
  split: ["a"],
});

async function owned(): Promise<Trip> {
  const hash = await hashOwnerSecret(SECRET);
  let trip = newTrip({ name: "Qingdao" }, ID, 1, { ownerSecret: SECRET, ownerSecretHash: hash });
  trip = withPromptPayId(withMember(trip, "a", "Bow"), "a", "0812345678");
  return withExpense(trip, expense());
}

const url = `https://app.example/api/owner/trips/${ID}`;
const put = (body: string, secret?: string, condition: Record<string, string> = { "if-none-match": "*" }) =>
  new Request(url, {
    method: "PUT",
    headers: { "content-type": "application/json", ...condition, ...(secret ? { authorization: `Bearer ${secret}` } : {}) },
    body,
  });

test("owner GET without the secret is 401 and a guest cannot read the full trip", async () => {
  const store = memoryOwnerStore();
  const trip = await owned();
  assert.equal((await handleOwnerRequest(put(serializeOwnerTrip(trip), SECRET), ID, store)).status, 201);
  assert.equal((await handleOwnerRequest(new Request(url), ID, store)).status, 401);
  assert.equal((await handleOwnerRequest(new Request(url, { headers: { authorization: "Bearer nope" } }), ID, store)).status, 403);
});

test("owner GET returns PromptPay IDs and never the owner secret", async () => {
  const store = memoryOwnerStore();
  const trip = await owned();
  const created = await handleOwnerRequest(put(serializeOwnerTrip(trip), SECRET), ID, store, 50);
  assert.equal(created.status, 201);
  const read = await handleOwnerRequest(new Request(url, { headers: { authorization: `Bearer ${SECRET}` } }), ID, store);
  const parsed = parseTripJson(await read.text());
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal(parsed.trip.ownerSecret, undefined);
  assert.equal(parsed.trip.members[0].promptPayId, "0812345678");
  assert.equal(read.headers.get("etag"), '"1"');
});

test("a stale owner write is rejected and a matching revision replaces the trip", async () => {
  const store = memoryOwnerStore();
  const trip = await owned();
  await handleOwnerRequest(put(serializeOwnerTrip(trip), SECRET), ID, store);
  const renamed = { ...trip, name: "Updated" };
  assert.equal((await handleOwnerRequest(put(serializeOwnerTrip(renamed), SECRET, { "if-match": '"9"' }), ID, store)).status, 412);
  const saved = await handleOwnerRequest(put(serializeOwnerTrip(renamed), SECRET, { "if-match": '"1"' }), ID, store);
  assert.equal(saved.status, 200);
  assert.equal(saved.headers.get("etag"), '"2"');
});

test("sharePromptPay is stored, and an unshared PromptPay ID stays off a later guest projection", async () => {
  const { serializePublishedTrip } = await import("./owner-api.ts");
  const trip = withPromptPayShared(await owned(), "a", true);
  const guest = parseTripJson(serializePublishedTrip(trip));
  assert.equal(guest.ok && guest.trip.members[0].promptPayId, "0812345678");
  const hidden = parseTripJson(serializePublishedTrip(withPromptPayShared(trip, "a", false)));
  assert.equal(hidden.ok && hidden.trip.members[0].promptPayId, undefined);
});
