"use client";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCircleInfo } from "@fortawesome/free-solid-svg-icons";
import { localeTag } from "@/lib/dates";
import { useI18n } from "@/lib/i18n";
import type { GuestSync } from "@/lib/use-share";

/** Says the trip is view-only and how fresh this copy is. */
export function GuestNote({ sync }: { sync?: GuestSync }) {
  const { t, locale } = useI18n();
  const when = sync?.publishedAt
    ? new Date(sync.publishedAt).toLocaleString(localeTag(locale), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
    : null;

  return (
    <div className="mb-3.5 flex items-start gap-2 rounded-xl bg-sun-soft px-3.5 py-2.5 text-sm text-sun-ink">
      <FontAwesomeIcon icon={faCircleInfo} className="mt-1" />
      <div role="status">
        <p>{sync?.revoked ? t.linkRevoked : t.guestNote}</p>
        {when && <p>{t.guestUpdated(when)}</p>}
        {sync?.failed && <p className="font-semibold">{t.guestStale}</p>}
      </div>
    </div>
  );
}
