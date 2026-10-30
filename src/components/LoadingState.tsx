"use client";

import { useI18n } from "@/lib/i18n";

/** Placeholder shaped like the trip page, so nothing jumps when the data arrives. */
export function LoadingState() {
  const { t } = useI18n();
  const block = "rounded-[18px] bg-line";
  return (
    <div role="status" aria-busy className="animate-pulse">
      <span className="sr-only">{t.loadingTrip}</span>
      <div className="mb-[18px] flex items-center gap-3">
        <div className="size-12 rounded-[14px] bg-line" />
        <div className="flex-1 space-y-2"><div className="h-6 w-2/3 rounded-md bg-line" /><div className="h-4 w-1/3 rounded-md bg-line" /></div>
      </div>
      <div className={`${block} mb-3 h-40`} />
      <div className={`${block} mb-3.5 h-20`} />
      <div className={`${block} h-48`} />
    </div>
  );
}
