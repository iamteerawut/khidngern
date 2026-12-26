"use client";

import { useI18n } from "@/lib/i18n";

export function LoadingState() {
  const { t } = useI18n();
  const block = "rounded-xl bg-line";
  return (
    <div role="status" aria-busy className="animate-pulse">
      <span className="sr-only">{t.loadingTrip}</span>
      <div className="mb-3 flex items-center gap-2">
        <div className="size-11 rounded-xl bg-line" />
        <div className="flex-1 space-y-1.5"><div className="h-5 w-2/3 rounded-md bg-line" /><div className="h-3 w-1/3 rounded-md bg-line" /></div>
      </div>
      <div className={`${block} mb-2 h-28`} />
      <div className={`${block} mb-2 h-16`} />
      <div className={`${block} h-36`} />
    </div>
  );
}
