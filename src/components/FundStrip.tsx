"use client";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faPlus, faTriangleExclamation, faWallet } from "@fortawesome/free-solid-svg-icons";
import { baht } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { cx } from "@/lib/ui";

/** The shared fund's balance with a top-up button, and a warning when it has been overspent. */
export function FundStrip({ fundLeft, canTopUp, onTopUp }: { fundLeft: number; canTopUp: boolean; onTopUp: () => void }) {
  const { t } = useI18n();
  return (
    <>
      <div className="mb-3.5 flex items-center gap-3 rounded-[18px] bg-white px-4 py-3.5">
        <FontAwesomeIcon icon={faWallet} className="text-2xl text-ink-soft" />
        <div className="flex-1">
          <div className="text-sm text-ink-soft">{t.fundLeft}</div>
          <div className={cx("text-2xl font-bold", fundLeft < 0 && "text-signal")}>{baht(fundLeft)}</div>
        </div>
        {canTopUp && (
          <button className="rounded-xl bg-mist px-4 py-[11px] font-semibold text-jade-deep" onClick={onTopUp}>
            <FontAwesomeIcon icon={faPlus} className="mr-1.5 text-xs" />{t.topUp}
          </button>
        )}
      </div>
      {fundLeft < -0.005 && (
        <div className="-mt-1 mb-3.5 flex items-start gap-2 px-0.5 text-sm text-signal">
          <FontAwesomeIcon icon={faTriangleExclamation} className="mt-1" />{t.fundOverdrawn}
        </div>
      )}
    </>
  );
}
