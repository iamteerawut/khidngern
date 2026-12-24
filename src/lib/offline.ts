"use client";

import { useEffect } from "react";
import { offlineTripPages, STARTER_TRIP_ID } from "./offline-pages";

/**
 * Ask the service worker to keep these pages (and the scripts they need) for offline use.
 * Pages opened by in-app navigation never go through the browser's page-load path, so the worker
 * only learns about them when we tell it.
 */
function precachePages(urls: string[]) {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  void navigator.serviceWorker.ready.then((reg) => reg.active?.postMessage({ type: "precache", urls })).catch(() => {});
}

/** Tell the worker this phone made the trip, so its page can open offline before it was ever loaded. */
export function announceOwnTrip(id: string) {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  void navigator.serviceWorker.ready.then((reg) => reg.active?.postMessage({ type: "trip", id })).catch(() => {});
}

/** From the home screen, save what a trip created later without signal will need. */
export function useOfflineStarterPages() {
  useEffect(() => precachePages(offlineTripPages(STARTER_TRIP_ID)), []);
}

/** Keep a trip's pages available offline once the trip has loaded. */
export function useOfflineTripPages(tripId: string, loaded: boolean) {
  useEffect(() => {
    if (loaded) precachePages(offlineTripPages(tripId));
  }, [loaded, tripId]);
}
