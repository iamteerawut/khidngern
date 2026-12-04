"use client";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowLeft, faChartPie, faEllipsis, faPlus } from "@fortawesome/free-solid-svg-icons";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmSheet } from "@/components/ConfirmSheet";
import { ExpenseSheet } from "@/components/ExpenseSheet";
import { FundStrip } from "@/components/FundStrip";
import { HistorySheet } from "@/components/HistorySheet";
import { MembersSheet } from "@/components/MembersSheet";
import { MyBalance } from "@/components/MyBalance";
import { PageHeader } from "@/components/PageHeader";
import { PayQrSheet } from "@/components/PayQrSheet";
import { PeopleStrip } from "@/components/PeopleStrip";
import { RecentExpenses } from "@/components/RecentExpenses";
import { TopupSheet } from "@/components/TopupSheet";
import { TripDetailsSheet } from "@/components/TripDetailsSheet";
import { TripHero } from "@/components/TripHero";
import { TripMenu } from "@/components/TripMenu";
import { TripUnavailable } from "@/components/TripUnavailable";
import { WhoAmI } from "@/components/WhoAmI";
import { calcTrip, type Transfer } from "@/lib/calc";
import { downloadText } from "@/lib/download";
import { useI18n } from "@/lib/i18n";
import { serializeTrip, tripBackupFileName } from "@/lib/trip-json";
import { useMe } from "@/lib/me";
import { useOfflineTripPages } from "@/lib/offline";
import { withExpense, withoutExpense, withTripDetails } from "@/lib/trip-ops";
import { useTrip, type TripApi } from "@/lib/use-trip";
import type { Expense, Trip } from "@/lib/types";
import { bottomBar, button, cx, iconButton, pageShell } from "@/lib/ui";

type Modal =
  | { kind: "members" | "topup" | "history" | "menu" | "details" | "confirmDelete" }
  | { kind: "expense"; editing: Expense | null }
  | null;

export default function TripPage() {
  const { id } = useParams<{ id: string }>();
  const api = useTrip(id);
  useOfflineTripPages(id, !!api.trip);
  return api.trip ? <TripScreen id={id} trip={api.trip} api={api} /> : <TripUnavailable loading={api.status === "loading"} />;
}

function TripScreen({ id, trip, api }: { id: string; trip: Trip; api: TripApi }) {
  const { update, remove, toast } = api;
  const { t } = useI18n();
  const router = useRouter();
  const me = useMe(id, trip.members);
  const [modal, setModal] = useState<Modal>(null);
  const [fresh, setFresh] = useState<string | null>(null); // the row to flash after saving
  const [paying, setPaying] = useState<Transfer | null>(null);

  const c = calcTrip(trip);
  const closed = trip.status === "closed";
  const close = () => setModal(null);

  const openAdd = () => {
    if (closed) return toast(t.tripClosed);
    if (trip.members.length === 0) {
      toast(t.addPeopleFirst);
      return setModal({ kind: "members" });
    }
    setModal({ kind: "expense", editing: null });
  };
  const edit = (e: Expense) => (closed ? toast(t.tripClosed) : setModal({ kind: "expense", editing: e }));

  const saveExpense = (e: Expense, { another }: { another: boolean }) => {
    update((tr) => withExpense(tr, e));
    if (!another) close();
    toast(t.expenseSaved);
    setFresh(e.id);
    setTimeout(() => setFresh(null), 2000);
  };
  const deleteExpense = (e: Expense) => {
    update((tr) => withoutExpense(tr, e.id));
    close();
    toast(t.expenseDeleted, { label: t.undo, run: () => update((tr) => withExpense(tr, e)) });
  };

  return (
    <main className={pageShell}>
      <PageHeader
        left={<Link href="/" className={iconButton} aria-label={t.back}><FontAwesomeIcon icon={faArrowLeft} /></Link>}
        title={trip.name}
        sub={<><span className={cx("inline-block size-[9px] rounded-full", closed ? "bg-ink-soft" : "bg-jade")} />{closed ? t.statusClosed : t.statusActive}</>}
        right={<button className={iconButton} onClick={() => setModal({ kind: "menu" })} aria-label={t.options}><FontAwesomeIcon icon={faEllipsis} /></button>}
      />

      <TripHero trip={trip} totals={c} />
      {me.needsPrompt && <WhoAmI members={trip.members} onPick={me.setMe} onSkip={me.skip} />}
      {me.meId && <MyBalance trip={trip} meId={me.meId} onPay={setPaying} />}
      <FundStrip fundLeft={c.fundLeft} canTopUp={!closed} onTopUp={() => setModal({ kind: "topup" })} />
      <PeopleStrip members={trip.members} meId={me.meId} onOpen={() => setModal({ kind: "members" })} />
      <RecentExpenses trip={trip} fresh={fresh} onEdit={edit} onSeeAll={() => setModal({ kind: "history" })} onAddPeople={() => setModal({ kind: "members" })} />

      <div className={bottomBar}>
        <Link href={`/trips/${id}/summary`} className={button("white")}><FontAwesomeIcon icon={faChartPie} /> {t.summary}</Link>
        {!closed && <button className={button("primary", { grow: true })} onClick={openAdd}><FontAwesomeIcon icon={faPlus} /> {t.addExpense}</button>}
      </div>

      {paying && <PayQrSheet trip={trip} transfer={paying} update={update} toast={toast} onClose={() => setPaying(null)} />}
      {modal?.kind === "members" && <MembersSheet trip={trip} update={update} toast={toast} onClose={close} meId={me.meId} onSetMe={me.setMe} />}
      {modal?.kind === "topup" && <TopupSheet trip={trip} update={update} toast={toast} onClose={close} />}
      {modal?.kind === "history" && <HistorySheet trip={trip} onClose={close} onEdit={edit} />}
      {modal?.kind === "expense" && (
        <ExpenseSheet trip={trip} editing={modal.editing} meId={me.meId} onClose={close} onSave={saveExpense} onDelete={deleteExpense} />
      )}
      {modal?.kind === "menu" && (
        <TripMenu
          tripId={id}
          onClose={close}
          onDetails={() => setModal({ kind: "details" })}
          onExport={() => {
            downloadText(tripBackupFileName(trip.name), serializeTrip(trip), "application/json");
            toast(t.backupSaved);
            close();
          }}
          onDelete={() => setModal({ kind: "confirmDelete" })}
        />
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
          message={t.confirmDeleteTrip}
          confirmLabel={t.deleteTrip}
          onClose={close}
          onConfirm={() => { remove(); router.push("/"); }}
        />
      )}
    </main>
  );
}
