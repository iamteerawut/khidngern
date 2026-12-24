"use client";

import { useEffect, useRef, useState } from "react";
import { liveUrl, watchTrip } from "./live-trip";
import { readSnapshot, tripSyncUrl } from "./remote";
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
    // A transient failure (including 429) need not wait for another edit.
    let retry: ReturnType<typeof setTimeout> | undefined;
    const schedule = () => {
      clearTimeout(retry);
      const pending = Object.values(shareStore.get()).some((r) => r.failed && !r.conflict && !r.revoked);
      if (pending && navigator.onLine && !document.hidden) retry = setTimeout(run, 65_000);
    };
    const unsubscribe = shareStore.subscribe(schedule);
    const stop = onReturn(run);
    return () => {
      clearTimeout(timer);
      clearTimeout(retry);
      unsubscribe();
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
  revoked?: boolean;
  /** The last check for a newer copy did not get through. */
  failed: boolean;
  /** When the copy on screen was published. */
  publishedAt?: number;
}

/** Only a visible view-only trip needs a live subscription. */
export function useGuestSync(id: string, guest: boolean, apply: (trip: Trip) => void): GuestSync | undefined {
  const [state, setState] = useState<GuestSync & { id: string }>();
  useEffect(() => {
    if (!guest) return;
    let revoked = false;
    let stop: (() => void) | undefined;
    let request: AbortController | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const check = async () => {
      clearTimeout(retry);
      request?.abort();
      const controller = new AbortController();
      request = controller;
      const timeout = setTimeout(() => controller.abort(), 15_000);
      const remote = await readSnapshot(id, fetch, controller.signal);
      clearTimeout(timeout);
      if (request !== controller) return;
      request = undefined;
      if (remote === "revoked") {
        revoked = true;
        stop?.();
        setState({ id, failed: false, revoked: true, publishedAt: syncedStore.get()[id] });
        return;
      }
      if (!remote) retry = setTimeout(check, 60_000);
      // A slower, older answer must not replace a newer copy.
      if (remote && remote.publishedAt >= (syncedStore.get()[id] ?? 0)) {
        syncedStore.set({ ...syncedStore.get(), [id]: remote.publishedAt });
        apply(remote.trip);
      }
      setState({ id, failed: !remote, publishedAt: syncedStore.get()[id] });
    };
    const pause = () => {
      stop?.();
      stop = undefined;
      clearTimeout(retry);
      request?.abort();
      request = undefined;
    };
    const offline = () => {
      if (revoked) return;
      pause();
      setState({ id, failed: true, publishedAt: syncedStore.get()[id] });
    };
    const resume = () => {
      if (revoked) return;
      if (!navigator.onLine) return offline();
      pause();
      if (document.visibilityState === "hidden") return;
      stop = watchTrip(liveUrl(tripSyncUrl(id), location.origin), check);
    };
    resume();
    const unsubscribe = onReturn(resume);
    window.addEventListener("offline", offline);
    return () => {
      unsubscribe();
      window.removeEventListener("offline", offline);
      pause();
    };
  }, [id, guest, apply]);
  return guest && state?.id === id ? state : undefined;
}
