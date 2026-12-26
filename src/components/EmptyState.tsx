import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import type { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import type { ReactNode } from "react";

export function EmptyState({ icon, title, children }: { icon: IconDefinition; title: string; children?: ReactNode }) {
  return (
    <div className="px-4 py-8 text-center text-ink-soft">
      <div className="mx-auto mb-2 grid size-12 place-items-center rounded-full bg-white text-xl text-ink-soft" aria-hidden>
        <FontAwesomeIcon icon={icon} />
      </div>
      <h2 className="mb-1 text-lg font-semibold text-ink">{title}</h2>
      {children && <div className="mx-auto flex max-w-[32ch] flex-col items-center gap-2 text-sm">{children}</div>}
    </div>
  );
}
