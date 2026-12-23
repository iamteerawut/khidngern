import { guestView, hashOwnerSecret } from "./access.ts";
import { tripFileName } from "./filename.ts";
import { migrateTripRates } from "./rates.ts";
import type { CategoryId, Expense, FundEntry, Member, Payment, SplitMode, Trip } from "./types.ts";

export const TRIP_JSON_FORMAT = "khidngern.trip";
export const TRIP_JSON_VERSION = 1;

export type ParseTripError = "notJson" | "notTrip" | "unsupportedVersion";
export type ParseTripResult =
  | { ok: true; trip: Trip; exportedAt: number; version: number }
  | { ok: false; error: ParseTripError };

/** Backup / future sync payload for one trip. Pretty-printed so a human can read it. */
export function serializeTrip(trip: Trip, exportedAt = Date.now()): string {
  return JSON.stringify(
    { format: TRIP_JSON_FORMAT, version: TRIP_JSON_VERSION, exportedAt, trip },
    null,
    2,
  );
}

const utf8ToBase64 = (text: string) => {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
};

const base64ToUtf8 = (b64: string) => {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
};

/** Chat-safe trip code: UTF-8 JSON as standard Base64. */
export const encodeTripText = (json: string) => utf8ToBase64(json);

/** Plain JSON, or Base64 of that JSON (whitespace in the code is ignored). */
export function unwrapTripText(text: string): string {
  const trimmed = text.replace(/^\uFEFF/, "").trim();
  if (trimmed.startsWith("{")) return trimmed;
  const compact = trimmed.replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
  try {
    const decoded = base64ToUtf8(compact).trim();
    if (decoded.startsWith("{")) return decoded;
  } catch {
    /* not base64 */
  }
  return trimmed;
}

export const tripBackupFileName = (tripName: string) => tripFileName("khidngern", tripName, "json");
export const tripGuestFileName = (tripName: string) => tripFileName("khidngern-view", tripName, "json");

/** Guest/share payload (see `guestView`). Fills the hash if this device has the secret. */
export async function serializeGuestTrip(trip: Trip, exportedAt = Date.now()): Promise<string> {
  let next = trip;
  if (trip.ownerSecret && !trip.ownerSecretHash) {
    next = { ...trip, ownerSecretHash: await hashOwnerSecret(trip.ownerSecret) };
  }
  return serializeTrip(guestView(next), exportedAt);
}

const CATEGORIES = new Set<string>(["food", "drink", "travel", "stay", "shop", "fun", "other"]);
const SPLIT_MODES = new Set<string>(["shares", "percent", "amount"]);

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isFiniteNumber = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isId = (v: unknown): v is string => typeof v === "string" && v.length > 0;

function parseMember(v: unknown): Member | null {
  if (!isRecord(v) || !isId(v.id) || typeof v.name !== "string" || typeof v.color !== "string") return null;
  const member: Member = { id: v.id, name: v.name, color: v.color };
  if (typeof v.promptPayId === "string") member.promptPayId = v.promptPayId;
  if (v.sharePromptPay === true && member.promptPayId) member.sharePromptPay = true;
  return member;
}

function parseWeights(v: unknown): Record<string, number> | undefined {
  if (!isRecord(v)) return undefined;
  const out: Record<string, number> = {};
  for (const [k, n] of Object.entries(v)) {
    if (!isFiniteNumber(n)) return undefined;
    out[k] = n;
  }
  return out;
}

function parseExpense(v: unknown): Expense | null {
  if (!isRecord(v)) return null;
  if (!isId(v.id) || typeof v.name !== "string" || !CATEGORIES.has(v.category as string)) return null;
  if (!isFiniteNumber(v.amount) || typeof v.currency !== "string" || !v.currency) return null;
  if (!isFiniteNumber(v.rate) || !isFiniteNumber(v.thb) || !isFiniteNumber(v.ts)) return null;
  if (typeof v.payer !== "string" || !v.payer) return null;
  if (!Array.isArray(v.split) || v.split.some((id) => typeof id !== "string")) return null;
  const expense: Expense = {
    id: v.id,
    name: v.name,
    category: v.category as CategoryId,
    amount: v.amount,
    currency: v.currency,
    rate: v.rate,
    thb: v.thb,
    payer: v.payer,
    split: v.split as string[],
    ts: v.ts,
  };
  if (typeof v.splitMode === "string" && SPLIT_MODES.has(v.splitMode)) expense.splitMode = v.splitMode as SplitMode;
  const weights = parseWeights(v.weights);
  if (v.weights !== undefined && weights === undefined) return null;
  if (weights) expense.weights = weights;
  if (typeof v.place === "string") expense.place = v.place;
  if (v.paidBack === true) expense.paidBack = true;
  return expense;
}

function parseFund(v: unknown): FundEntry | null {
  if (!isRecord(v) || !isId(v.id) || !isId(v.memberId) || !isFiniteNumber(v.amount) || !isFiniteNumber(v.ts)) return null;
  return { id: v.id, memberId: v.memberId, amount: v.amount, ts: v.ts };
}

function parsePayment(v: unknown): Payment | null {
  if (!isRecord(v) || !isId(v.id) || !isId(v.from) || !isId(v.to) || !isFiniteNumber(v.amount) || !isFiniteNumber(v.ts)) return null;
  return { id: v.id, from: v.from, to: v.to, amount: v.amount, ts: v.ts };
}

function mapAll<T>(list: unknown, parse: (v: unknown) => T | null): T[] | null {
  if (!Array.isArray(list)) return null;
  const out: T[] = [];
  for (const item of list) {
    const parsed = parse(item);
    if (!parsed) return null;
    out.push(parsed);
  }
  return out;
}

function parseRates(v: unknown): Record<string, number> | undefined {
  if (v === undefined) return undefined;
  if (!isRecord(v)) return undefined;
  const out: Record<string, number> = {};
  for (const [code, rate] of Object.entries(v)) {
    if (!isFiniteNumber(rate)) return undefined;
    out[code] = rate;
  }
  return out;
}

/** Reconstruct a trip from JSON. Extra unknown keys are dropped. */
function parseTrip(v: unknown): Trip | null {
  if (!isRecord(v) || !isId(v.id) || typeof v.name !== "string") return null;
  if (v.status !== "active" && v.status !== "closed") return null;
  if (!isFiniteNumber(v.createdAt)) return null;
  const members = mapAll(v.members, parseMember);
  const fund = mapAll(v.fund, parseFund);
  const expenses = mapAll(v.expenses, parseExpense);
  const payments = mapAll(v.payments, parsePayment);
  if (!members || !fund || !expenses || !payments) return null;
  const trip: Trip = { id: v.id, name: v.name, status: v.status, members, fund, expenses, payments, createdAt: v.createdAt };
  if (typeof v.startDate === "string") trip.startDate = v.startDate;
  if (typeof v.endDate === "string") trip.endDate = v.endDate;
  if (typeof v.currency === "string") trip.currency = v.currency;
  const rates = parseRates(v.rates);
  if (v.rates !== undefined && rates === undefined) return null;
  if (rates) trip.rates = rates;
  if (isFiniteNumber(v.ratesFetchedAt)) trip.ratesFetchedAt = v.ratesFetchedAt;
  if (isFiniteNumber(v.rate)) trip.rate = v.rate;
  if (isId(v.ownerSecret)) trip.ownerSecret = v.ownerSecret;
  if (typeof v.ownerSecretHash === "string" && /^[0-9a-f]{64}$/i.test(v.ownerSecretHash)) trip.ownerSecretHash = v.ownerSecretHash.toLowerCase();
  return trip;
}

export function parseTripJson(text: string): ParseTripResult {
  let value: unknown;
  try {
    value = JSON.parse(unwrapTripText(text));
  } catch {
    return { ok: false, error: "notJson" };
  }
  if (!isRecord(value) || value.format !== TRIP_JSON_FORMAT) return { ok: false, error: "notTrip" };
  if (value.version !== TRIP_JSON_VERSION) {
    return { ok: false, error: typeof value.version === "number" ? "unsupportedVersion" : "notTrip" };
  }
  if (!isFiniteNumber(value.exportedAt)) return { ok: false, error: "notTrip" };
  const trip = parseTrip(value.trip);
  if (!trip) return { ok: false, error: "notTrip" };
  return { ok: true, trip: migrateTripRates(trip), exportedAt: value.exportedAt, version: TRIP_JSON_VERSION };
}
