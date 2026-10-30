"use client";

import { useSyncExternalStore } from "react";
import { installKind, type InstallKind, type InstallState } from "./install-kind";

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const listeners = new Set<() => void>();
let deferred: InstallEvent | null = null;
let installed = false;
let started = false;

const emit = () => listeners.forEach((fn) => fn());

/** Start listening for the browser's install signals. Call once, as early as possible. */
export function startPwa() {
  if (started || typeof window === "undefined") return;
  started = true;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); // keep it so we can offer install at a good moment
    deferred = e as InstallEvent;
    emit();
  });
  window.addEventListener("appinstalled", () => {
    installed = true;
    deferred = null;
    emit();
  });
}

const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
const isIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent);

const state = (): InstallState => ({ installed: installed || isStandalone(), hasPrompt: !!deferred, ios: isIos() });

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

export function useInstall() {
  const kind = useSyncExternalStore<InstallKind>(subscribe, () => installKind(state()), () => "none");
  return {
    kind,
    install: async () => {
      if (!deferred) return;
      await deferred.prompt();
      const { outcome } = await deferred.userChoice;
      if (outcome === "accepted") installed = true;
      deferred = null;
      emit();
    },
  };
}
