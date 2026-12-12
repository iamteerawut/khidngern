import assert from "node:assert/strict";
import { test } from "node:test";
import { guestView } from "./access.ts";
import { encodeTripText, parseTripJson, serializeGuestTrip, serializeTrip, tripBackupFileName, tripGuestFileName } from "./trip-json.ts";
import { newTrip, withExpense, withMember, withPromptPayId } from "./trip-ops.ts";
import type { Expense, Trip } from "./types.ts";

const expense = (over: Partial<Expense> = {}): Expense => ({
  id: "e1",
  ts: 1_700_000_000_000,
  name: "Dinner",
  category: "food",
  amount: 457,
  currency: "CNY",
  rate: 5.02,
  thb: 2294.14,
  payer: "a",
  split: ["a", "b"],
  ...over,
});

function sample(): Trip {
  const t = newTrip(
    { name: "Qingdao 2026", startDate: "2026-11-12", endDate: "2026-11-18", currency: "CNY", rates: { THB: 1, CNY: 5.02 }, ratesFetchedAt: 1_700_000_111_000 },
    "trip-1",
    1_700_000_000_000,
    { ownerSecret: "secret-aaa", ownerSecretHash: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" },
  );
  const withPeople = withMember(withMember(t, "a", "Bow"), "b", "Ink");
  return withExpense(withPromptPayId(withPeople, "a", "0812345678"), expense());
}

test("the backup file name keeps Thai and ends in .json", () => {
  assert.equal(tripBackupFileName("ชิงเต๋า Trip 2026"), "khidngern-ชิงเต๋า-Trip-2026.json");
});

test("serializeTrip writes a versioned envelope around the trip", () => {
  const json = serializeTrip(sample(), 1_800_000_000_000);
  const body = JSON.parse(json);
  assert.equal(body.format, "khidngern.trip");
  assert.equal(body.version, 1);
  assert.equal(body.exportedAt, 1_800_000_000_000);
  assert.equal(body.trip.id, "trip-1");
  assert.equal(body.trip.name, "Qingdao 2026");
  assert.equal(body.trip.members[0].promptPayId, "0812345678");
  assert.equal(body.trip.rates.CNY, 5.02);
  assert.ok(json.includes("\n"), "pretty-printed so a human can read the backup");
});

test("an expense already paid back round-trips, and a false flag is not invented", () => {
  const original = { ...sample(), expenses: [expense({ paidBack: true })] };
  const parsed = parseTripJson(serializeTrip(original, 9));
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal(parsed.trip.expenses[0].paidBack, true);
  const plain = parseTripJson(serializeTrip(sample(), 9));
  assert.equal(plain.ok, true);
  if (!plain.ok) return;
  assert.equal("paidBack" in plain.trip.expenses[0], false);
});

test("a trip round-trips through JSON with the same people, expenses and rates", () => {
  const original = sample();
  const parsed = parseTripJson(serializeTrip(original, 9));
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal(parsed.exportedAt, 9);
  assert.equal(parsed.version, 1);
  assert.deepEqual(parsed.trip, original);
});

test("a leading byte-order mark does not break import", () => {
  const parsed = parseTripJson("\uFEFF" + serializeTrip(sample(), 1));
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal(parsed.trip.id, "trip-1");
});

test("a trip code is base64 of the JSON and round-trips, including Thai names and wrapped lines", () => {
  const original = { ...sample(), name: "ชิงเต่า Trip" };
  const json = serializeTrip(original, 9);
  const code = encodeTripText(json);
  assert.equal(code.includes("{"), false);
  assert.notEqual(code, json);
  const parsed = parseTripJson(code);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal(parsed.trip.name, "ชิงเต่า Trip");
  assert.deepEqual(parsed.trip, original);
  const wrapped = `${code.slice(0, 48)}\n${code.slice(48)}`;
  const fromWrap = parseTripJson(wrapped);
  assert.equal(fromWrap.ok, true);
  if (!fromWrap.ok) return;
  assert.equal(fromWrap.trip.id, "trip-1");
});

test("a leftover payment method is dropped on import", () => {
  const body = JSON.parse(serializeTrip(sample(), 1)) as { trip: { expenses: Array<Record<string, unknown>> } };
  body.trip.expenses[0].method = "card";
  const parsed = parseTripJson(JSON.stringify(body));
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal("method" in parsed.trip.expenses[0], false);
});

test("legacy single-rate trips are migrated on import", () => {
  const legacy = {
    format: "khidngern.trip",
    version: 1,
    exportedAt: 1,
    trip: {
      id: "old",
      name: "Osaka",
      status: "active",
      members: [],
      fund: [],
      expenses: [{ id: "e", ts: 2, name: "", category: "food", amount: 100, currency: "JPY", rate: 0.23, thb: 23, payer: "a", split: ["a"] }],
      payments: [],
      createdAt: 1,
      currency: "JPY",
      rate: 0.23,
    },
  };
  const parsed = parseTripJson(JSON.stringify(legacy));
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.equal(parsed.trip.rate, undefined);
  assert.equal(parsed.trip.rates?.JPY, 0.23);
  assert.equal(parsed.trip.expenses[0].thb, 23);
});

test("garbage, a spreadsheet, and a raw trip without the envelope are rejected", () => {
  assert.deepEqual(parseTripJson("not json"), { ok: false, error: "notJson" });
  assert.deepEqual(parseTripJson("Date,Note\n2026-11-14,Dinner"), { ok: false, error: "notJson" });
  assert.deepEqual(parseTripJson(JSON.stringify(sample())), { ok: false, error: "notTrip" });
  assert.deepEqual(parseTripJson(JSON.stringify({ format: "khidngern.trip", version: 1, exportedAt: 1, trip: { id: "" } })), { ok: false, error: "notTrip" });
});

test("a newer envelope version is rejected so we do not silently drop fields", () => {
  const newer = { format: "khidngern.trip", version: 2, exportedAt: 1, trip: sample() };
  assert.deepEqual(parseTripJson(JSON.stringify(newer)), { ok: false, error: "unsupportedVersion" });
});

test("the view-only file name is distinct from the owner backup", () => {
  assert.equal(tripGuestFileName("ชิงเต๋า Trip 2026"), "khidngern-view-ชิงเต๋า-Trip-2026.json");
});

test("an owner backup keeps the secret and PromptPay; a guest file has neither", async () => {
  const original = sample();
  const ownerBody = JSON.parse(serializeTrip(original, 1));
  assert.equal(ownerBody.trip.ownerSecret, "secret-aaa");
  assert.equal(ownerBody.trip.members[0].promptPayId, "0812345678");
  const guestBody = JSON.parse(await serializeGuestTrip(original, 1));
  assert.equal(guestBody.trip.ownerSecret, undefined);
  assert.equal(guestBody.trip.ownerSecretHash, original.ownerSecretHash);
  assert.equal(guestBody.trip.members[0].promptPayId, undefined);
  assert.ok(!JSON.stringify(guestBody).includes("0812345678"));
  assert.ok(!JSON.stringify(guestBody).includes("secret-aaa"));
});

test("importing an owner backup restores edit access; a guest file does not", async () => {
  const original = sample();
  const owner = parseTripJson(serializeTrip(original, 1));
  assert.equal(owner.ok && owner.trip.ownerSecret, "secret-aaa");
  const guest = parseTripJson(await serializeGuestTrip(original, 1));
  assert.equal(guest.ok && guest.trip.ownerSecret, undefined);
  assert.equal(guest.ok && guest.trip.ownerSecretHash, original.ownerSecretHash);
});

test("guestView is what a share payload looks like", () => {
  const guest = guestView(sample());
  assert.equal(guest.ownerSecret, undefined);
  assert.equal(guest.members[0].promptPayId, undefined);
});
