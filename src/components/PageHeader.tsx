import type { ReactNode } from "react";
import { ellipsis } from "@/lib/ui";

interface Props {
  left?: ReactNode;
  title: string;
  sub?: ReactNode;
  right?: ReactNode;
}

export function PageHeader({ left, title, sub, right }: Props) {
  return (
    <header className="mb-[18px] flex items-center gap-3">
      {left}
      <div className="min-w-0 flex-1">
        <h1 className={`${ellipsis} text-2xl font-bold`}>{title}</h1>
        {sub && <div className="flex min-w-0 items-center gap-1.5 text-sm text-ink-soft">{typeof sub === "string" ? <span className="truncate">{sub}</span> : sub}</div>}
      </div>
      {right}
    </header>
  );
}
