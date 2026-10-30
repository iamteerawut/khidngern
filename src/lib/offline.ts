"use client";

import { useEffect } from "react";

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

/** Not a real trip: its pages are saved so the worker can build the page of a trip created while offline. */
const STARTER_ID = "00000000-0000-4000-8000-000000000000";

/** From the home screen, save what a trip created later without signal will need. */
export function useOfflineStarterPages() {
  useEffect(() => precachePages([`/trips/${STARTER_ID}`, `/trips/${STARTER_ID}/summary`]), []);
}

/** Keep a trip's pages available offline once the trip has loaded. */
export function useOfflineTripPages(tripId: string, loaded: boolean) {
  useEffect(() => {
    if (loaded) precachePages([`/trips/${tripId}`, `/trips/${tripId}/summary`]);
  }, [loaded, tripId]);
}
