"use client";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowLeft, faChartPie, faEllipsis, faPlus, faShareNodes } from "@fortawesome/free-solid-svg-icons";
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
import { MyBalance } from "@/components/MyBalance";
import { OwnerCodeSheet } from "@/components/OwnerCodeSheet";
import { PageHeader } from "@/components/PageHeader";
import { PayQrSheet } from "@/components/PayQrSheet";
import { PeopleStrip } from "@/components/PeopleStrip";
import { RecentExpenses } from "@/components/RecentExpenses";
import { OwnerConflictNotice } from "@/components/OwnerConflictNotice";
import { StorageNotice } from "@/components/StorageNotice";
import { TopupSheet } from "@/components/TopupSheet";
import { TripDetailsSheet } from "@/components/TripDetailsSheet";
import { TripHero } from "@/components/TripHero";
import { TripMenu } from "@/components/TripMenu";
import { TripUnavailable } from "@/components/TripUnavailable";
import { WhoAmI } from "@/components/WhoAmI";
import { isOwner } from "@/lib/access";
import { calcTrip, type Transfer } from "@/lib/calc";
import { downloadText } from "@/lib/download";
import { useI18n } from "@/lib/i18n";
import { shareNow } from "@/lib/share";
import { useShareRecord } from "@/lib/use-share";
import { encodeTripText, serializeTrip, tripBackupFileName } from "@/lib/trip-json";
import { useMe } from "@/lib/me";
import { useOfflineTripPages } from "@/lib/offline";
import { tripUsesFund, withExpense, withoutExpense, withTripDetails } from "@/lib/trip-ops";
import { useTrip, type TripApi } from "@/lib/use-trip";
import type { Expense, Trip } from "@/lib/types";
import { bottomBar, button, cx, iconButton, pageShell } from "@/lib/ui";

type Modal =
  | { kind: "members" | "topup" | "history" | "menu" | "details" | "confirmDelete" | "claim" | "ownerCode" | "confirmCode" }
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

  const copyTripCode = async () => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("no clipboard");
      await navigator.clipboard.writeText(encodeTripText(serializeTrip(trip)));
      toast(t.tripCodeCopied);
      close();
    } catch {
      toast(t.couldntCopyTripCode);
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
      {me.meId && <MyBalance trip={trip} meId={me.meId} canEdit={owned} onPay={setPaying} />}
      {tripUsesFund(trip) && (
        <FundStrip fundLeft={c.fundLeft} canTopUp={owned && !closed} onTopUp={() => setModal({ kind: "topup" })} />
      )}
      <RecentExpenses trip={trip} fresh={fresh} onEdit={edit} onSeeAll={() => setModal({ kind: "history" })} canEdit={owned && !closed} />

      <div className={bottomBar}>
        <Link href={`/trips/${id}/summary`} className={cx(button("white", { grow: closed || !owned }), "!px-3")}><FontAwesomeIcon icon={faChartPie} /> {t.summary}</Link>
        {owned && !closed && <button className={cx(button("primary", { grow: true }), "!px-3")} onClick={openAdd}><FontAwesomeIcon icon={faPlus} /> {trip.members.length ? t.addExpense : t.addPeople}</button>}
      </div>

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
          onExport={() => {
            downloadText(tripBackupFileName(trip.name), serializeTrip(trip), "application/json");
            toast(t.backupSaved);
            close();
          }}
          onCopyTripCode={() => setModal({ kind: "confirmCode" })}
          onCopySecret={() => void copyOwnerCode()}
          onCopyShareLink={() => void copyShareLink()}
          onClaim={() => setModal({ kind: "claim" })}
          onDelete={() => setModal({ kind: "confirmDelete" })}
        />
      )}
      {modal?.kind === "confirmCode" && (
        <ConfirmSheet
          title={t.copyTripCode}
          message={t.confirmCopyCode}
          confirmLabel={t.copyCode}
          onClose={close}
          onConfirm={() => void copyTripCode()}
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
