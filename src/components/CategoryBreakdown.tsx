"use client";

import { CATEGORIES } from "@/lib/constants";
import { baht, pctLabel } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { card, emptyMsg, sectionHead } from "@/lib/ui";
import { CategoryIcon } from "./CategoryIcon";

/** Spending per category as labelled bars, biggest first. */
export function CategoryBreakdown({ byCategory, total }: { byCategory: Record<string, number>; total: number }) {
  const { t } = useI18n();
  const rows = CATEGORIES.map((k) => ({ k, v: byCategory[k.id] ?? 0 })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v);

  return (
    <>
      <div className={sectionHead}><span>{t.byCategory}</span></div>
      <div className={card}>
        {rows.length === 0 && <div className={emptyMsg}>{t.noItems}</div>}
        {rows.map(({ k, v }) => {
          const pct = total ? (v / total) * 100 : 0;
          return (
            <div className="mb-3.5 last:mb-0" key={k.id}>
              <div className="mb-1.5 flex items-center justify-between font-medium">
                <span className="inline-flex items-center gap-2"><CategoryIcon category={k} /> {t.categories[k.id]}</span>
                <span><b className="font-bold">{baht(v)}</b><small className="ml-1.5 text-meta text-ink-soft">{pctLabel(pct)}</small></span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-mist">
                <i className="block h-full min-w-1 rounded-full" style={{ width: `${pct}%`, background: k.color }} />
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
