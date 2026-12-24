import { isOwner, newOwnerAccess } from "./access.ts";
import { BACKUP_ID, BACKUP_TOKEN, IV_BYTES, MAX_PLAINTEXT, readSnapshot } from "./cloud-backup-wire.ts";
import { parseTripJson, serializeTrip } from "./trip-json.ts";
import type { Trip } from "./types.ts";

const encoder = new TextEncoder();
const randomBytes = (length: number) => crypto.getRandomValues(new Uint8Array(length));
const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
const importKey = (bytes: Uint8Array<ArrayBuffer>) => crypto.subtle.importKey("raw", bytes, "AES-GCM", false, ["encrypt", "decrypt"]);
const algorithm = (id: string, iv: Uint8Array<ArrayBuffer>) => ({
  name: "AES-GCM", iv, additionalData: encoder.encode("kg1:" + id),
});

function parseCode(code: string) {
  const [version, id, token, key, ...extra] = code.replace(/\s/g, "").split(".");
  if (version !== "kg1" || !BACKUP_ID.test(id) || !BACKUP_TOKEN.test(token) || !/^k[0-9a-f]{64}$/.test(key) || extra.length) {
    throw new Error("Invalid recovery code");
  }
  return { id, token, key: Uint8Array.from(key.slice(1).match(/../g)!, (pair) => parseInt(pair, 16)) };
}

async function request(fetchImpl: typeof fetch, id: string, token: string, method: "PUT" | "GET" | "DELETE", body?: ArrayBuffer) {
  const origin = (process.env.NEXT_PUBLIC_SYNC_URL ?? "").replace(/\/$/, "");
  const response = await fetchImpl(origin + "/api/backups/" + id, {
    method, body, cache: "no-store", credentials: "omit", redirect: "error", referrerPolicy: "no-referrer",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/octet-stream" },
  });
  if (response.status !== ({ PUT: 201, GET: 200, DELETE: 204 })[method]) throw new Error("Backup request failed");
  return response;
}

export async function backupTrip(trip: Trip, fetchImpl: typeof fetch = fetch) {
  if (!isOwner(trip)) throw new Error("Owner required");
  // The original owner's credentials are unnecessary even inside the encrypted snapshot.
  const text = serializeTrip({ ...trip, ownerSecret: undefined, ownerSecretHash: undefined });
  const plaintext = encoder.encode(text);
  if (plaintext.length > MAX_PLAINTEXT) throw new RangeError();
  if (!parseTripJson(text).ok) throw new Error("Invalid trip");
  const id = crypto.randomUUID();
  const token = hex(randomBytes(32));
  const key = randomBytes(32);
  const iv = randomBytes(IV_BYTES);
  const ciphertext = await crypto.subtle.encrypt(algorithm(id, iv), await importKey(key), plaintext);
  const snapshot = new Uint8Array(IV_BYTES + ciphertext.byteLength);
  snapshot.set(iv);
  snapshot.set(new Uint8Array(ciphertext), IV_BYTES);
  await request(fetchImpl, id, token, "PUT", snapshot.buffer);
  return ["kg1", id, token, "k" + hex(key)].join(".");
}

export async function restoreTrip(code: string, fetchImpl: typeof fetch = fetch): Promise<Trip> {
  const { id, token, key } = parseCode(code);
  const snapshot = await readSnapshot(await request(fetchImpl, id, token, "GET"));
  const plaintext = await crypto.subtle.decrypt(
    algorithm(id, snapshot.subarray(0, IV_BYTES)), await importKey(key), snapshot.subarray(IV_BYTES),
  );
  const result = parseTripJson(new TextDecoder("utf-8", { fatal: true }).decode(plaintext));
  if (!result.ok) throw new Error("Invalid snapshot");
  return { ...result.trip, id: crypto.randomUUID(), ...await newOwnerAccess() };
}

export async function deleteBackup(code: string, fetchImpl: typeof fetch = fetch) {
  const { id, token } = parseCode(code);
  await request(fetchImpl, id, token, "DELETE");
}
