import type { ReactNode } from "react";
import type { Member } from "@/lib/types";
import { chip } from "@/lib/ui";
import { Avatar } from "./Avatar";

/** A person as a tappable chip. Pass `on` for a toggle (selected state is announced), omit it for a plain button. */
export function MemberChip({ member, on, suffix, onClick }: { member: Member; on?: boolean; suffix?: ReactNode; onClick: () => void }) {
  return (
    <button className={chip(!!on)} aria-pressed={on} onClick={onClick}>
      <Avatar member={member} />{member.name}{suffix}
    </button>
  );
}
