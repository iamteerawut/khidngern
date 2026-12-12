import type { ReactNode } from "react";
import { cx } from "@/lib/ui";

/** A labelled on/off switch (a real checkbox underneath, so keyboards and screen readers work). */
export function Switch({ checked, onChange, children, className }: { checked: boolean; onChange: (checked: boolean) => void; children: ReactNode; className?: string }) {
  return (
    <label className={cx("mt-2 flex min-h-11 cursor-pointer items-center gap-3 px-0.5 text-sm font-medium text-ink-soft", className)}>
      <input type="checkbox" role="switch" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span
        className="relative h-7 w-12 shrink-0 rounded-full bg-[#c7c7cc] transition-colors after:absolute after:left-0.5 after:top-0.5 after:size-6 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:bg-jade peer-checked:after:translate-x-5 peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-jade"
        aria-hidden
      />
      {children}
    </label>
  );
}
