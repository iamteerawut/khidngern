"use client";

import { useEffect } from "react";
import { startPwa } from "@/lib/pwa";

startPwa();

/** Registers the service worker (production only, so development stays uncached). */
export function PwaRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);
  return null;
}
