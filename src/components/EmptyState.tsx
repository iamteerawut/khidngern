import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import type { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import type { ReactNode } from "react";

export function EmptyState({ icon, title, children }: { icon: IconDefinition; title: string; children?: ReactNode }) {
  return (
    <div className="px-6 py-14 text-center text-ink-soft">
      <div className="mx-auto mb-3 grid size-16 place-items-center rounded-full bg-white text-2xl text-ink-soft" aria-hidden>
        <FontAwesomeIcon icon={icon} />
      </div>
      <h2 className="mb-1 text-xl font-bold text-ink">{title}</h2>
      {children && <div className="mx-auto flex max-w-[28ch] flex-col items-center gap-3">{children}</div>}
    </div>
  );
}
