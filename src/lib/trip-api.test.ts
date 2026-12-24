import assert from "node:assert/strict";
import { test } from "node:test";
import { hashOwnerSecret } from "./access.ts";
import { handleTripRequest, memoryTripStore } from "./trip-api.ts";
import { parseTripJson, serializeTrip } from "./trip-json.ts";
import { newTrip, withExpense, withMember, withPromptPayId } from "./trip-ops.ts";
import type { Expense, Trip } from "./types.ts";

const ID = "11111111-1111-4111-8111-111111111111";
const SECRET = "test";

const expense = (): Expense => ({
  id: "e1",
  ts: 1_700_000_000_000,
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
  const t = newTrip({ name: "Qingdao" }, ID, 1, { ownerSecret: SECRET, ownerSecretHash: hash });
  return withExpense(withPromptPayId(withMember(t, "a", "Bow"), "a", "0812345678"), expense());
}

const put = (body: string, secret?: string, condition: Record<string, string> = { "if-none-match": "*" }) =>
  new Request(`https://app.example/api/trips/${ID}`, {
    method: "PUT",
    headers: {
      "content-type": "application/json",
      ...condition,
      ...(secret ? { authorization: `Bearer ${secret}` } : {}),
    },
    body,
  });

const get = () => new Request(`https://app.example/api/trips/${ID}`);

test("GET of an unknown trip is 404", async () => {
  const res = await handleTripRequest(get(), ID, memoryTripStore());
  assert.equal(res.status, 404);
});

test("PUT without the owner secret is 401", async () => {
  const trip = await owned();
  const res = await handleTripRequest(put(serializeTrip(trip)), ID, memoryTripStore());
  assert.equal(res.status, 401);
});

test("PUT with the wrong secret is 403", async () => {
  const trip = await owned();
  const res = await handleTripRequest(put(serializeTrip(trip), "nope"), ID, memoryTripStore());
  assert.equal(res.status, 403);
});

test("PUT stores a guest view: no secret, no PromptPay", async () => {
  const trip = await owned();
  const store = memoryTripStore();
  const putRes = await handleTripRequest(put(serializeTrip(trip), SECRET), ID, store, 1_800_000_000_000);
  assert.equal(putRes.status, 201);
  assert.equal(putRes.headers.get("etag"), '"1"');
  assert.match(putRes.headers.get("access-control-expose-headers") ?? "", /etag/i);

  const getRes = await handleTripRequest(get(), ID, store);
  assert.equal(getRes.status, 200);
  assert.equal(getRes.headers.get("etag"), '"1"');
  assert.equal(await putRes.text(), await getRes.clone().text());
  const parsed = parseTripJson(await getRes.text());
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal(parsed.trip.ownerSecret, undefined);
  assert.equal(parsed.trip.members[0].promptPayId, undefined);
  assert.equal(parsed.trip.ownerSecretHash, await hashOwnerSecret(SECRET));
  assert.equal(parsed.trip.name, "Qingdao");
  assert.equal(JSON.parse(await (await handleTripRequest(get(), ID, store)).text()).exportedAt, 1_800_000_000_000);
});

test("a later PUT with the same secret replaces the trip", async () => {
  const trip = await owned();
  const store = memoryTripStore();
  await handleTripRequest(put(serializeTrip(trip), SECRET), ID, store);
  const renamed = { ...trip, name: "Qingdao 2026" };
  const res = await handleTripRequest(put(serializeTrip(renamed), SECRET, { "if-match": '"1"' }), ID, store);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("etag"), '"2"');
  const parsed = parseTripJson(await (await handleTripRequest(get(), ID, store)).text());
  assert.equal(parsed.ok && parsed.trip.name, "Qingdao 2026");
});

test("PUT of a different trip id than the URL is 400", async () => {
  const trip = { ...(await owned()), id: "22222222-2222-4222-8222-222222222222" };
  const res = await handleTripRequest(put(serializeTrip(trip), SECRET), ID, memoryTripStore());
  assert.equal(res.status, 400);
});

test("OPTIONS is allowed for the share origin", async () => {
  const res = await handleTripRequest(new Request(`https://app.example/api/trips/${ID}`, { method: "OPTIONS" }), ID, memoryTripStore());
  assert.equal(res.status, 204);
  assert.ok(res.headers.get("access-control-allow-origin"));
  assert.match(res.headers.get("access-control-allow-methods") ?? "", /DELETE/);
  assert.match(res.headers.get("access-control-allow-headers") ?? "", /if-match, if-none-match/i);
});

test("PUT requires an explicit create or exact current strong ETag", async () => {
  const store = memoryTripStore();
  const body = serializeTrip(await owned());
  const write = (condition: Record<string, string>) => handleTripRequest(put(body, SECRET, condition), ID, store);
  assert.equal((await write({})).status, 428);
  assert.equal((await write({ "if-match": '"1"' })).status, 412);
  assert.equal((await write({ "if-none-match": "*" })).status, 201);
  assert.equal((await write({})).status, 428);
  assert.equal((await write({ "if-none-match": "*" })).status, 412);
  assert.equal((await write({ "if-match": '"1"', "if-none-match": "*" })).status, 412);
  for (const invalid of ["*", "1", 'W/"1"', '"2"', '"1", "2"']) {
    assert.equal((await write({ "if-match": invalid })).status, 412);
  }
  assert.equal((await store.get(ID))?.revision, 1);
});

test("only the owner can revoke the current revision; old links stay gone", async () => {
  const store = memoryTripStore();
  const body = serializeTrip(await owned());
  const remove = (secret?: string, match?: string) => handleTripRequest(new Request(get(), {
    method: "DELETE",
    headers: {
      ...(secret ? { authorization: "Bearer " + secret } : {}),
      ...(match ? { "if-match": match } : {}),
    },
  }), ID, store);
  assert.equal((await remove(SECRET, '"1"')).status, 404);
  await handleTripRequest(put(body, SECRET), ID, store);
  assert.equal((await remove()).status, 401);
  assert.equal((await remove("wrong", '"1"')).status, 403);
  assert.equal((await remove(SECRET)).status, 428);
  assert.equal((await remove(SECRET, '"2"')).status, 412);
  assert.equal((await remove(SECRET, '"1"')).status, 204);
  const gone = await handleTripRequest(get(), ID, store);
  assert.equal(gone.status, 410);
  assert.equal(gone.headers.get("access-control-allow-origin"), "*");
  assert.deepEqual(await gone.json(), { error: "revoked" });
  assert.equal((await handleTripRequest(put(body, SECRET), ID, store)).status, 410);
  assert.equal((await remove(SECRET, '"1"')).status, 410);
});
