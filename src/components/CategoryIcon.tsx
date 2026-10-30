import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import type { CATEGORIES } from "@/lib/constants";

type Category = (typeof CATEGORIES)[number];

/** Category glyph in its own colour; `tile` puts it on a tinted rounded square. */
export function CategoryIcon({ category, tile }: { category: Category; tile?: boolean }) {
  if (!tile) return <FontAwesomeIcon icon={category.icon} fixedWidth style={{ color: category.color }} />;
  return (
    <span
      className="grid size-10 shrink-0 place-items-center rounded-xl text-base"
      style={{ color: category.color, background: `color-mix(in srgb, ${category.color} 16%, white)` }}
      aria-hidden
    >
      <FontAwesomeIcon icon={category.icon} />
    </span>
  );
}
