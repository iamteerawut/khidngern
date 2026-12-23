"use client";

import { useEffect, useRef, useState } from "react";
import { fetchRemoteTrip } from "./remote";
import { publishShared, shareStore, syncedStore, type ShareRecord } from "./share";
import type { Trip } from "./types";

/** Runs `run` when the app comes back to the screen or the phone gets signal again. */
function onReturn(run: () => void) {
  window.addEventListener("online", run);
  document.addEventListener("visibilitychange", run);
  return () => {
    window.removeEventListener("online", run);
    document.removeEventListener("visibilitychange", run);
  };
}

/** Keeps shared links current: shortly after any change, and again when leaving or returning to the app. */
export function useAutoPublish(trips: Trip[]) {
  // One publish at a time, so an older copy can't arrive after a newer one.
  const queue = useRef(Promise.resolve());
  useEffect(() => {
    const run = () => {
      queue.current = queue.current.then(publishShared).catch(() => {});
    };
    const timer = setTimeout(run, 1000);
    const stop = onReturn(run);
    return () => {
      clearTimeout(timer);
      stop();
    };
  }, [trips]);
}

/** This device's share record for a trip, if its link was sent from here. */
export function useShareRecord(id: string) {
  const [record, setRecord] = useState<ShareRecord>();
  useEffect(() => {
    const load = () => setRecord(shareStore.get()[id]);
    queueMicrotask(load);
    return shareStore.subscribe(load);
  }, [id]);
  return record;
}

export interface GuestSync {
  /** The last check for a newer copy did not get through. */
  failed: boolean;
  /** When the copy on screen was published. */
  publishedAt?: number;
}

/** For a view-only trip: fetches the owner's latest copy on opening it and on returning to the app. */
export function useGuestSync(id: string, guest: boolean, apply: (trip: Trip) => void): GuestSync | undefined {
  const [state, setState] = useState<GuestSync & { id: string }>();
  useEffect(() => {
    if (!guest) return;
    let live = true;
    const check = async () => {
      if (document.visibilityState === "hidden") return;
      const remote = await fetchRemoteTrip(id);
      if (!live) return;
      // A slower, older answer must not replace a newer copy.
      if (remote && remote.publishedAt >= (syncedStore.get()[id] ?? 0)) {
        syncedStore.set({ ...syncedStore.get(), [id]: remote.publishedAt });
        apply(remote.trip);
      }
      setState({ id, failed: !remote, publishedAt: syncedStore.get()[id] });
    };
    void check();
    const stop = onReturn(() => void check());
    return () => {
      live = false;
      stop();
    };
  }, [id, guest, apply]);
  return guest && state?.id === id ? state : undefined;
}
