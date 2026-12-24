import { baht } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { cx } from "@/lib/ui";

/** Use the same wording for a member's remaining balance on both trip screens. */
export function PersonalBalance({ net }: { net: number }) {
  const { t } = useI18n();
  const even = Math.abs(net) < 0.005;
  return (
    <strong className={cx("wrap-anywhere", even || net > 0 ? "text-jade-deep" : "text-signal")}>
      {even ? t.youAreEven : net > 0 ? t.youGetBack(baht(net)) : t.youOwe(baht(-net))}
    </strong>
  );
}
