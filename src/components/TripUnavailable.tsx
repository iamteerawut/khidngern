"use client";

import { faCircleQuestion } from "@fortawesome/free-solid-svg-icons";
import Link from "next/link";
import { useState } from "react";
import { useI18n } from "@/lib/i18n";
import { button, pageShell } from "@/lib/ui";
import { ClaimOwnerSheet } from "./ClaimOwnerSheet";
import { EmptyState } from "./EmptyState";
import { LoadingState } from "./LoadingState";

/** What a trip page shows while the trip is loading, or when the link doesn't lead anywhere. */
export function TripUnavailable({ loading, revoked, onOpenOwner }: { loading: boolean; revoked?: boolean; onOpenOwner?: (secret: string) => Promise<boolean> }) {
  const { t } = useI18n();
  const [claiming, setClaiming] = useState(false);
  return (
    <main className={pageShell}>
      {loading ? (
        <LoadingState />
      ) : (
        <EmptyState icon={faCircleQuestion} title={revoked ? t.linkRevoked : t.tripNotFound}>
          {!revoked && <p>{t.tripNotFoundHint}</p>}
          {!revoked && onOpenOwner && (
            <button type="button" className={button("white", { compact: true })} onClick={() => setClaiming(true)}>{t.openOwnerTrip}</button>
          )}
          <Link href="/" className={button("white", { compact: true })}>{t.backHome}</Link>
        </EmptyState>
      )}
      {claiming && onOpenOwner && (
        <ClaimOwnerSheet
          onClaim={onOpenOwner}
          onClose={() => setClaiming(false)}
        />
      )}
    </main>
  );
}
