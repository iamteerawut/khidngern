"use client";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowLeft, faEllipsis, faLock, faLockOpen, faPlus, faShareNodes } from "@fortawesome/free-solid-svg-icons";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { ClaimOwnerSheet } from "@/components/ClaimOwnerSheet";
import { ConfirmSheet } from "@/components/ConfirmSheet";
import { ExpenseSheet } from "@/components/ExpenseSheet";
import { FundStrip } from "@/components/FundStrip";
import { GuestNote } from "@/components/GuestNote";
import { HistorySheet } from "@/components/HistorySheet";
import { MembersSheet } from "@/components/MembersSheet";
import { OwnerCodeSheet } from "@/components/OwnerCodeSheet";
import { PageHeader } from "@/components/PageHeader";
import { PayQrSheet } from "@/components/PayQrSheet";
import { PeopleStrip } from "@/components/PeopleStrip";
import { PersonCard } from "@/components/PersonCard";
import { RecentExpenses } from "@/components/RecentExpenses";
import { OwnerConflictNotice } from "@/components/OwnerConflictNotice";
import { SettleSection } from "@/components/SettleSection";
import { StorageNotice } from "@/components/StorageNotice";
import { TopupSheet } from "@/components/TopupSheet";
import { TripDetailsSheet } from "@/components/TripDetailsSheet";
import { TripHero } from "@/components/TripHero";
import { TripMenu } from "@/components/TripMenu";
import { TripUnavailable } from "@/components/TripUnavailable";
import { WhoAmI } from "@/components/WhoAmI";
import { isOwner } from "@/lib/access";
import { calcTrip, settle, type Transfer } from "@/lib/calc";
import { useI18n } from "@/lib/i18n";
import { shareNow } from "@/lib/share";
import { useShareRecord } from "@/lib/use-share";
import { useMe } from "@/lib/me";
import { useOfflineTripPages } from "@/lib/offline";
import { tripUsesFund, withExpense, withoutExpense, withoutPayment, withTripDetails } from "@/lib/trip-ops";
import { useTrip, type TripApi } from "@/lib/use-trip";
import type { Expense, Trip } from "@/lib/types";
import { bottomBar, button, cx, iconButton, pageShell, sectionHead } from "@/lib/ui";

type Modal =
  | { kind: "members" | "topup" | "history" | "menu" | "details" | "confirmDelete" | "claim" | "ownerCode" | "confirmClose" }
  | { kind: "expense"; editing: Expense | null; fromHistory?: boolean }
  | null;

export default function TripPage() {
  const { id } = useParams<{ id: string }>();
  const api = useTrip(id);
  useOfflineTripPages(id, !!api.trip);
  return api.trip ? <TripScreen id={id} trip={api.trip} api={api} /> : <TripUnavailable revoked={api.status === "revoked"} loading={api.status === "loading"} onOpenOwner={api.openOwner} />;
}

function TripScreen({ id, trip, api }: { id: string; trip: Trip; api: TripApi }) {
  const { update, claim, remove, toast } = api;
  const { t } = useI18n();
  const router = useRouter();
  const me = useMe(id, trip.members);
  const shared = useShareRecord(id);
  const [modal, setModal] = useState<Modal>(null);
  const [fresh, setFresh] = useState<string | null>(null); // the row to flash after saving
  const [paying, setPaying] = useState<Transfer | null>(null);

  const c = calcTrip(trip);
  const closed = trip.status === "closed";
  const owned = isOwner(trip);
  const close = () => setModal(null);
  const hasActivity = trip.expenses.length > 0 || trip.payments.length > 0;

  const openAdd = () => {
    if (!owned) return toast(t.guestReadOnly);
    if (closed) return toast(t.tripClosed);
    if (trip.members.length === 0) {
      return setModal({ kind: "members" });
    }
    setModal({ kind: "expense", editing: null });
  };
  const edit = (e: Expense, fromHistory = false) => {
    if (!owned) return toast(t.guestReadOnly);
    if (closed) return toast(t.tripClosed);
    setModal({ kind: "expense", editing: e, fromHistory });
  };
  /** Back to the expense list when the edit started there, so its filters and place stay. */
  const leaveExpense = () => {
    setModal((current) => (current?.kind === "expense" && current.fromHistory ? { kind: "history" } : null));
  };

  const copyOwnerCode = async () => {
    const secret = trip.ownerSecret;
    if (!secret) return;
    try {
      if (!navigator.clipboard?.writeText) throw new Error("no clipboard");
      await navigator.clipboard.writeText(secret);
      toast(t.ownerCodeCopied);
      close();
    } catch {
      setModal({ kind: "ownerCode" });
    }
  };

  const copyShareLink = async () => {
    if (!await shareNow(trip)) return toast(t.shareReviewFailed);
    const url = `${location.origin}/trips/${trip.id}`;
    try {
      if (!navigator.clipboard?.writeText) throw new Error("no clipboard");
      await navigator.clipboard.writeText(url);
      toast(t.shareLinkCopied);
      if (shared) close();
    } catch {
      toast(t.couldntCopyLink);
    }
  };

  const saveExpense = (e: Expense, { another }: { another: boolean }) => {
    update((tr) => withExpense(tr, e));
    if (!another) leaveExpense();
    toast(t.expenseSaved);
    setFresh(e.id);
    setTimeout(() => setFresh(null), 2000);
  };
  const deleteExpense = (e: Expense) => {
    update((tr) => withoutExpense(tr, e.id));
    leaveExpense();
    toast(t.expenseDeleted, { label: t.undo, run: () => update((tr) => withExpense(tr, e)) });
  };

  return (
    <main className={pageShell}>
      <PageHeader
        left={<Link href="/" className={iconButton} aria-label={t.back}><FontAwesomeIcon icon={faArrowLeft} /></Link>}
        title={trip.name}
        sub={<><span className={cx("inline-block size-[9px] rounded-full", closed ? "bg-ink-soft" : "bg-jade")} />{closed ? t.statusClosed : t.statusActive}</>}
        right={
          <button
            className="flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-white px-2.5 text-sm font-semibold"
            onClick={() => setModal({ kind: "menu" })}
            aria-label={owned ? [t.share, t.options].join(" · ") : t.options}
          >
            {owned && <><FontAwesomeIcon icon={faShareNodes} className="text-jade-deep" />{t.share}</>}
            <FontAwesomeIcon icon={faEllipsis} />
          </button>
        }
      />

      {owned && shared?.conflict && (
        <button type="button" className="mb-2 w-full rounded-xl bg-sun-soft p-2.5 text-left text-xs text-sun-ink" onClick={() => setModal({ kind: "menu" })}>
          {t.shareConflict} <strong>{t.reviewShared} ›</strong>
        </button>
      )}
      <StorageNotice />
      <OwnerConflictNotice />
      <TripHero trip={trip} totals={c} meId={me.meId}>
        <PeopleStrip members={trip.members} meId={me.meId} onOpen={() => setModal({ kind: "members" })} />
      </TripHero>
      {!owned && <GuestNote sync={api.sync} />}
      {me.needsPrompt && !modal && <WhoAmI members={trip.members} onPick={me.setMe} onSkip={me.skip} />}
      {tripUsesFund(trip) && (
        <FundStrip fundLeft={c.fundLeft} canTopUp={owned && !closed} onTopUp={() => setModal({ kind: "topup" })} />
      )}
      {trip.members.length > 0 && (
        <div id="settle-up">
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
        </div>
      )}
      <RecentExpenses trip={trip} fresh={fresh} onEdit={edit} onSeeAll={() => setModal({ kind: "history" })} canEdit={owned && !closed} />
      {owned && !closed && hasActivity && (
        <button type="button" className={cx(button("white", { block: true }), "mt-3")} onClick={() => setModal({ kind: "confirmClose" })}>
          <FontAwesomeIcon icon={faLock} /> {t.closeTrip}
        </button>
      )}

      {owned && (
        <div className={bottomBar}>
          {closed ? (
            <button className={button("white", { grow: true })} onClick={() => update((tr) => ({ ...tr, status: "active" }))}><FontAwesomeIcon icon={faLockOpen} /> {t.reopenTrip}</button>
          ) : (
            <button className={cx(button("primary", { grow: true }), "!px-3")} onClick={openAdd}><FontAwesomeIcon icon={faPlus} /> {trip.members.length ? t.addExpense : t.addPeople}</button>
          )}
        </div>
      )}

      {paying && <PayQrSheet trip={trip} transfer={paying} update={update} toast={toast} canEdit={owned} onClose={() => setPaying(null)} />}
      {modal?.kind === "members" && (
        <MembersSheet
          trip={trip}
          update={update}
          toast={toast}
          onClose={close}
          meId={me.meId}
          onSetMe={me.setMe}
          readOnly={!owned}
          onTopUp={owned && !closed ? () => setModal({ kind: "topup" }) : undefined}
        />
      )}
      {modal?.kind === "topup" && <TopupSheet trip={trip} update={update} toast={toast} onClose={close} />}
      {(modal?.kind === "history" || (modal?.kind === "expense" && modal.fromHistory)) && (
        <HistorySheet
          trip={trip}
          covered={modal.kind === "expense"}
          highlightId={fresh}
          onClose={close}
          onEdit={(e) => edit(e, true)}
        />
      )}
      {modal?.kind === "expense" && owned && (
        <ExpenseSheet trip={trip} editing={modal.editing} meId={me.meId} onClose={leaveExpense} onSave={saveExpense} onDelete={deleteExpense} />
      )}
      {modal?.kind === "menu" && (
        <TripMenu
          trip={trip}
          owned={owned}
          shared={shared}
          onClose={close}
          onDetails={() => setModal({ kind: "details" })}
          onCopySecret={() => void copyOwnerCode()}
          onCopyShareLink={() => void copyShareLink()}
          onClaim={() => setModal({ kind: "claim" })}
          onDelete={() => setModal({ kind: "confirmDelete" })}
        />
      )}
      {modal?.kind === "claim" && (
        <ClaimOwnerSheet
          onClaim={async (secret) => {
            const ok = await claim(secret);
            if (ok) toast(t.ownerClaimed);
            return ok;
          }}
          onClose={close}
        />
      )}
      {modal?.kind === "ownerCode" && trip.ownerSecret && (
        <OwnerCodeSheet secret={trip.ownerSecret} onClose={close} />
      )}
      {modal?.kind === "details" && (
        <TripDetailsSheet
          title={t.tripDetails}
          submitLabel={t.save}
          initial={trip}
          trip={trip}
          onSubmit={(d) => { update((tr) => withTripDetails(tr, d)); close(); }}
          onClose={close}
        />
      )}
      {modal?.kind === "confirmClose" && (
        <ConfirmSheet
          title={t.closeTrip}
          message={t.confirmClose}
          confirmLabel={t.closeTrip}
          onClose={close}
          onConfirm={() => { update((tr) => ({ ...tr, status: "closed" })); close(); }}
        />
      )}
      {modal?.kind === "confirmDelete" && (
        <ConfirmSheet
          danger
          title={t.deleteTrip}
          message={owned && shared && !shared.revoked ? t.confirmDeleteShared : t.confirmDeleteTrip}
          confirmLabel={t.deleteTrip}
          onClose={close}
          onConfirm={async () => {
            if (!await remove()) return toast(owned && shared && !shared.revoked ? t.deleteShareFailed : t.cloudStorage);
            router.push("/");
          }}
        />
      )}
    </main>
  );
}
