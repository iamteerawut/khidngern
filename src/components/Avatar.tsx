import { initial, readableBg } from "@/lib/format";
import type { Member } from "@/lib/types";
import { cx } from "@/lib/ui";

export function Avatar({ member, large }: { member: Member; large?: boolean }) {
  return (
    <span
      className={cx("grid shrink-0 place-items-center rounded-full font-semibold text-white", large ? "size-10 text-base" : "size-7 text-xs")}
      style={{ background: readableBg(member.color) }}
    >
      {initial(member.name)}
    </span>
  );
}
