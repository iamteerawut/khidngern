"use client";

import { useSyncExternalStore } from "react";
import { createStore } from "./storage/persistent";
import type { Dict } from "./i18n/en";
import type { Member } from "./types";

// Which person on a trip this device's owner is. Stored only on this device.
const store = createStore<Record<string, string>>("khidngern.me", {});
const SKIPPED = "skipped";

const setFor = (tripId: string, value: string | null) => {
  const next = { ...store.get() };
  if (value) next[tripId] = value;
  else delete next[tripId];
  store.set(next);
};

/** The member this device's owner picked as themself (null if not chosen, or if they said "not now"). */
export function useMe(tripId: string, members: Member[]) {
  const raw = useSyncExternalStore(store.subscribe, () => store.get()[tripId] ?? "", () => "");
  const meId = raw && raw !== SKIPPED && members.some((m) => m.id === raw) ? raw : null;
  return {
    meId,
    /** Show the "which one are you?" prompt: not chosen yet and not dismissed. */
    needsPrompt: members.length > 0 && !meId && raw !== SKIPPED,
    setMe: (id: string | null) => setFor(tripId, id),
    skip: () => setFor(tripId, SKIPPED),
  };
}

/** "You" for the device owner, otherwise the person's name. */
export const displayName = (member: Member | undefined, meId: string | null, t: Dict) =>
  !member ? "?" : member.id === meId ? t.you : member.name;
