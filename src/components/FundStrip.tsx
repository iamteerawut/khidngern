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
      <div className="mb-2 flex items-center gap-2 rounded-xl bg-white px-3 py-2.5">
        <FontAwesomeIcon icon={faWallet} className="text-lg text-ink-soft" />
        <div className="flex-1">
          <div className="text-xs text-ink-soft">{t.fundLeft}</div>
          <div className={cx("text-xl font-semibold", fundLeft < 0 && "text-signal")}>{baht(fundLeft)}</div>
        </div>
        {canTopUp && (
          <button className="min-h-11 rounded-xl bg-mist px-3 text-sm font-semibold text-jade-deep" onClick={onTopUp}>
            <FontAwesomeIcon icon={faPlus} className="mr-1.5 text-xs" />{t.topUp}
          </button>
        )}
      </div>
      {fundLeft < -0.005 && (
        <div className="-mt-0.5 mb-2 flex items-start gap-2 px-0.5 text-xs text-signal">
          <FontAwesomeIcon icon={faTriangleExclamation} className="mt-1" />{t.fundOverdrawn}
        </div>
      )}
    </>
  );
}
