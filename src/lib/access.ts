import type { Trip } from "./types.ts";

export const isOwner = (trip: Pick<Trip, "ownerSecret">) =>
  typeof trip.ownerSecret === "string" && trip.ownerSecret.length > 0;

/** View-only copy: no owner secret, and only the PromptPay ids marked for sharing. Hash stays so the owner can claim it. */
export function guestView(trip: Trip): Trip {
  return {
    ...trip,
    ownerSecret: undefined,
    members: trip.members.map((m) => {
      if (m.sharePromptPay) return m;
      const member = { ...m };
      delete member.promptPayId;
      return member;
    }),
  };
}

export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export const hashOwnerSecret = (secret: string) => sha256Hex(secret);

export async function newOwnerAccess(): Promise<{ ownerSecret: string; ownerSecretHash: string }> {
  const ownerSecret = crypto.randomUUID();
  return { ownerSecret, ownerSecretHash: await hashOwnerSecret(ownerSecret) };
}

/** Unlock a guest copy. Returns null if the secret does not match the stored hash. */
export async function claimOwner(trip: Trip, secret: string): Promise<Trip | null> {
  if (!trip.ownerSecretHash || isOwner(trip)) return null;
  if (await hashOwnerSecret(secret) !== trip.ownerSecretHash) return null;
  return { ...trip, ownerSecret: secret };
}

/** Local trips from before secrets existed become owned by this device. Guest copies already have a hash. */
export function migrateTripAccess(trip: Trip, generateSecret: () => string): Trip {
  if (trip.ownerSecret || trip.ownerSecretHash) return trip;
  return { ...trip, ownerSecret: generateSecret() };
}

/**
 * Restoring a guest file over the same trip on the owner phone must not drop the secret.
 * The incoming trip body still wins (including stripped PromptPay ids).
 */
export function keepLocalOwnerSecret(current: Trip | undefined, incoming: Trip): Trip {
  if (
    current?.ownerSecret &&
    current.ownerSecretHash &&
    incoming.ownerSecretHash === current.ownerSecretHash &&
    !incoming.ownerSecret
  ) {
    return { ...incoming, ownerSecret: current.ownerSecret };
  }
  return incoming;
}
