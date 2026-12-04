"use client";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowLeft, faDownload, faFileArrowDown, faPrint } from "@fortawesome/free-solid-svg-icons";
import Link from "next/link";
import { calcTrip, settle } from "@/lib/calc";
import { CATEGORIES } from "@/lib/constants";
import { localeTag, toDateInput } from "@/lib/dates";
import { downloadText } from "@/lib/download";
import { expensesCsv } from "@/lib/export";
import { tripFileName } from "@/lib/filename";
import { isOwner } from "@/lib/access";
import { serializeGuestTrip, serializeTrip, tripBackupFileName, tripGuestFileName } from "@/lib/trip-json";
import { baht, pctLabel } from "@/lib/format";
import { expenseName, useI18n } from "@/lib/i18n";
import { useToast } from "@/lib/toast";
import { formatRange } from "@/lib/trip-dates";
import type { Trip } from "@/lib/types";
import { button, iconButton } from "@/lib/ui";

const th = "px-2 py-1.5 text-left text-meta font-semibold text-ink-soft";
const td = "px-2 py-1.5 align-top";
const num = "text-right tabular-nums whitespace-nowrap";

/** A plain, printable summary of the whole trip. Use the browser's print dialog to save it as a PDF. */
export function ReportView({ trip }: { trip: Trip }) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const owned = isOwner(trip);
  const tag = localeTag(locale);
  const c = calcTrip(trip);
  const name = (id: string) => (id === "fund" ? t.fund : (trip.members.find((m) => m.id === id)?.name ?? "?"));
  const transfers = settle(trip.members, c.net);
  const cats = CATEGORIES.map((k) => ({ k, v: c.byCategory[k.id] ?? 0 })).filter((x) => x.v > 0).sort((a, b) => b.v - a.v);
  const expenses = trip.expenses.slice().sort((a, b) => a.ts - b.ts);
  const section = "mb-6 break-inside-avoid";
  const h2 = "mb-2 text-lg font-bold";

  return (
    <article className="text-ink print:text-black">
      <div className="mb-5 flex flex-wrap items-center gap-2.5 print:hidden">
        <Link href={`/trips/${trip.id}`} className={iconButton} aria-label={t.back}><FontAwesomeIcon icon={faArrowLeft} /></Link>
        <button type="button" className={button("primary", { compact: true })} onClick={() => window.print()}><FontAwesomeIcon icon={faPrint} /> {t.printPdf}</button>
        <button type="button" className={button("white", { compact: true })} onClick={() => downloadText(tripFileName("expenses", trip.name, "csv"), expensesCsv(trip, t), "text/csv;charset=utf-8")}>
          <FontAwesomeIcon icon={faDownload} /> {t.downloadCsv}
        </button>
        {owned && (
          <button type="button" className={button("white", { compact: true })} onClick={() => {
            downloadText(tripBackupFileName(trip.name), serializeTrip(trip), "application/json");
            toast(t.backupSaved);
          }}>
            <FontAwesomeIcon icon={faFileArrowDown} /> {t.downloadBackup}
          </button>
        )}
        <button type="button" className={button("white", { compact: true })} onClick={async () => {
          downloadText(tripGuestFileName(trip.name), await serializeGuestTrip(trip), "application/json");
          toast(t.guestSaved);
        }}>
          <FontAwesomeIcon icon={faFileArrowDown} /> {t.downloadGuest}
        </button>
      </div>

      <header className="mb-5">
        <p className="text-meta font-medium text-ink-soft">{t.reportTitle} · {t.generatedOn(new Date().toLocaleDateString(tag, { day: "numeric", month: "short", year: "numeric" }))}</p>
        <h1 className="text-3xl font-bold">{trip.name}</h1>
        {trip.startDate && <p className="text-ink-soft">{formatRange(trip.startDate, trip.endDate, tag)}</p>}
      </header>

      <section className={section}>
        <p className="text-sm text-ink-soft">{t.totalSpent}</p>
        <p className="text-4xl font-bold">{baht(c.total)}</p>
        <p className="text-sm text-ink-soft">
          {t.memberCount(trip.members.length)} · {t.average} {baht(trip.members.length ? c.total / trip.members.length : 0)} {t.perPerson}
        </p>
      </section>

      {cats.length > 0 && (
        <section className={section}>
          <h2 className={h2}>{t.byCategory}</h2>
          <table className="w-full text-sm">
            <tbody>
              {cats.map(({ k, v }) => (
                <tr className="border-b border-line" key={k.id}><td className={td}>{t.categories[k.id]}</td><td className={`${td} ${num}`}>{baht(v)}</td><td className={`${td} ${num} text-ink-soft`}>{pctLabel((v / c.total) * 100)}</td></tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <section className={section}>
        <h2 className={h2}>{t.everyone}</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b-2 border-line"><th className={th}> </th><th className={`${th} ${num}`}>{t.paidSoFar}</th><th className={`${th} ${num}`}>{t.theirShare}</th><th className={`${th} ${num}`}>{t.csv.balance}</th></tr></thead>
            <tbody>
              {trip.members.map((m) => (
                <tr className="border-b border-line" key={m.id}>
                  <td className={`${td} font-medium`}>{m.name}</td><td className={`${td} ${num}`}>{baht(c.paid[m.id])}</td><td className={`${td} ${num}`}>{baht(c.share[m.id])}</td>
                  <td className={`${td} ${num} font-semibold`}>{c.net[m.id] > 0.005 ? `+${baht(c.net[m.id])}` : c.net[m.id] < -0.005 ? `−${baht(-c.net[m.id])}` : baht(0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className={section}>
        <h2 className={h2}>{t.settleUp}</h2>
        {transfers.length === 0 ? <p className="text-sm text-ink-soft">{trip.payments.length ? t.allSettled : t.nothingToSettle}</p> : (
          <ul className="text-sm">
            {transfers.map((x) => (
              <li className="flex justify-between gap-3 border-b border-line px-2 py-1.5" key={x.from + x.to}><span className="font-medium">{name(x.from)} → {name(x.to)}</span><span className={num}>{baht(x.amount)}</span></li>
            ))}
          </ul>
        )}
        {trip.payments.length > 0 && (
          <>
            <p className="mb-1 mt-3 text-meta font-semibold text-ink-soft">{t.paidSection}</p>
            <ul className="text-sm">
              {trip.payments.slice().sort((a, b) => a.ts - b.ts).map((p) => (
                <li className="flex justify-between gap-3 border-b border-line px-2 py-1.5 text-ink-soft" key={p.id}><span>{toDateInput(p.ts)} · {name(p.from)} → {name(p.to)}</span><span className={num}>{baht(p.amount)}</span></li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section>
        <h2 className={h2}>{t.allExpenses} ({expenses.length})</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[34rem] text-sm">
            <thead><tr className="border-b-2 border-line"><th className={th}>{t.csv.date}</th><th className={th}>{t.csv.note}</th><th className={th}>{t.csv.paidBy}</th><th className={th}>{t.csv.splitBetween}</th><th className={`${th} ${num}`}>{t.csv.thb}</th></tr></thead>
            <tbody>
              {expenses.map((e) => (
                <tr className="break-inside-avoid border-b border-line" key={e.id}>
                  <td className={`${td} whitespace-nowrap`}>{toDateInput(e.ts)}</td>
                  <td className={td}>
                    <span className="font-medium">{expenseName(e, t)}</span>
                    <span className="block text-meta text-ink-soft">{[t.categories[e.category], e.place, e.currency !== "THB" ? `${e.amount.toFixed(2)} ${e.currency}` : undefined].filter(Boolean).join(" · ")}</span>
                  </td>
                  <td className={td}>{name(e.payer)}</td>
                  <td className={td}>{e.splitMode ? t.splitCustom : e.split.map(name).join(", ")}</td>
                  <td className={`${td} ${num}`}>{baht(e.thb)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </article>
  );
}
