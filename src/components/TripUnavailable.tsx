"use client";

import { faCircleQuestion } from "@fortawesome/free-solid-svg-icons";
import Link from "next/link";
import { useI18n } from "@/lib/i18n";
import { button, pageShell } from "@/lib/ui";
import { EmptyState } from "./EmptyState";
import { LoadingState } from "./LoadingState";

/** What a trip page shows while the trip is loading, or when the link doesn't lead anywhere. */
export function TripUnavailable({ loading, revoked }: { loading: boolean; revoked?: boolean }) {
  const { t } = useI18n();
  return (
    <main className={pageShell}>
      {loading ? (
        <LoadingState />
      ) : (
        <EmptyState icon={faCircleQuestion} title={revoked ? t.linkRevoked : t.tripNotFound}>
          {!revoked && <p>{t.tripNotFoundHint}</p>}
          <Link href="/" className={button("white", { compact: true })}>{t.backHome}</Link>
        </EmptyState>
      )}
    </main>
  );
}
