"use client";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowLeft, faArrowUpFromBracket, faLock, faLockOpen } from "@fortawesome/free-solid-svg-icons";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { ConfirmSheet } from "@/components/ConfirmSheet";
import { GuestNote } from "@/components/GuestNote";
import { PageHeader } from "@/components/PageHeader";
import { PayQrSheet } from "@/components/PayQrSheet";
import { PersonCard } from "@/components/PersonCard";
import { SettleSection } from "@/components/SettleSection";
import { ShareSheet } from "@/components/ShareSheet";
import { Slip } from "@/components/Slip";
import { OwnerConflictNotice } from "@/components/OwnerConflictNotice";
import { TripUnavailable } from "@/components/TripUnavailable";
import { isOwner } from "@/lib/access";
import { calcTrip, settle, type Transfer } from "@/lib/calc";
import { slipFileName } from "@/lib/filename";
import { useI18n } from "@/lib/i18n";
import { useMe } from "@/lib/me";
import { useOfflineTripPages } from "@/lib/offline";
import { renderSlipPng, slipImageInput } from "@/lib/slipImage";
import { withoutPayment } from "@/lib/trip-ops";
import { useTrip, type TripApi } from "@/lib/use-trip";
import type { Trip } from "@/lib/types";
import { bottomBar, button, iconButton, pageShell, sectionHead } from "@/lib/ui";

export default function SummaryPage() {
  const { id } = useParams<{ id: string }>();
  const api = useTrip(id);
  useOfflineTripPages(id, !!api.trip);
  return api.trip ? <SummaryScreen id={id} trip={api.trip} api={api} /> : <TripUnavailable revoked={api.status === "revoked"} loading={api.status === "loading"} onOpenOwner={api.openOwner} />;
}

function SummaryScreen({ id, trip, api }: { id: string; trip: Trip; api: TripApi }) {
  const { update, toast } = api;
  const { t, locale } = useI18n();
  const me = useMe(id, trip.members);
  const [confirmingClose, setConfirmingClose] = useState(false);
  const [paying, setPaying] = useState<Transfer | null>(null);
  const [sharing, setSharing] = useState(false);

  const c = calcTrip(trip);
  const closed = trip.status === "closed";
  const owned = isOwner(trip);

  return (
    <main className={pageShell}>
      <PageHeader
        left={<Link href={`/trips/${id}`} className={iconButton} aria-label={t.back}><FontAwesomeIcon icon={faArrowLeft} /></Link>}
        title={t.summaryTitle}
        sub={<span className="truncate">{owned ? `${trip.name} · ${t.latest}` : trip.name}</span>}
        right={<button className={iconButton} onClick={() => setSharing(true)} aria-label={t.shareReceipt}><FontAwesomeIcon icon={faArrowUpFromBracket} /></button>}
      />

      <OwnerConflictNotice />
      {!owned && <GuestNote sync={api.sync} />}
      <SettleSection
        trip={trip}
        meId={me.meId}
        transfers={settle(trip.members, c.net)}
        canEdit={owned}
        onPay={setPaying}
        onUndo={(paymentId) => {
          update((tr) => withoutPayment(tr, paymentId));
          toast(t.paymentRemoved);
        }}
      />

      <div className={sectionHead}><span>{t.everyone}</span></div>
      {trip.members.map((m) => (
        <PersonCard key={m.id} member={m} isMe={m.id === me.meId} net={c.net[m.id]} paid={c.paid[m.id]} share={c.share[m.id]} />
      ))}

      <div className={sectionHead}><span>{t.receipt}</span></div>
      <Slip trip={trip} meId={me.meId} />

      {owned && (
        <div className={bottomBar}>
          {closed ? (
            <button className={button("white", { block: true })} onClick={() => update((tr) => ({ ...tr, status: "active" }))}><FontAwesomeIcon icon={faLockOpen} /> {t.reopenTrip}</button>
          ) : (
            <button className={button("dark", { grow: true })} onClick={() => setConfirmingClose(true)}><FontAwesomeIcon icon={faLock} /> {t.closeTrip}</button>
          )}
        </div>
      )}

      {sharing && (
        <ShareSheet
          title={t.shareReceipt}
          image={{ filename: slipFileName(trip.name), render: () => renderSlipPng(slipImageInput(trip, locale, t)) }}
          toast={toast}
          onClose={() => setSharing(false)}
        />
      )}
      {paying && <PayQrSheet trip={trip} transfer={paying} update={update} toast={toast} canEdit={owned} onClose={() => setPaying(null)} />}
      {confirmingClose && (
        <ConfirmSheet
          title={t.closeTrip}
          message={t.confirmClose}
          confirmLabel={t.closeTrip}
          onClose={() => setConfirmingClose(false)}
          onConfirm={() => { update((tr) => ({ ...tr, status: "closed" })); setConfirmingClose(false); }}
        />
      )}
    </main>
  );
}
