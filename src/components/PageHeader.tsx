import type { ReactNode } from "react";
import { ellipsis } from "@/lib/ui";

export function PageHeader({ left, title, sub, right }: { left?: ReactNode; title: string; sub?: ReactNode; right?: ReactNode }) {
  return (
    <header className="mb-2 flex items-center gap-2">
      {left}
      <div className="min-w-0 flex-1">
        <h1 className={`${ellipsis} text-xl font-semibold tracking-tight`}>{title}</h1>
        {sub && <div className="flex min-w-0 items-center gap-1.5 text-xs text-ink-soft">{typeof sub === "string" ? <span className="truncate">{sub}</span> : sub}</div>}
      </div>
      {right}
    </header>
  );
}
