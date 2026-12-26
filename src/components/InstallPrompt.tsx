"use client";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faChevronRight, faMobileScreenButton } from "@fortawesome/free-solid-svg-icons";
import { useState } from "react";
import { useI18n } from "@/lib/i18n";
import { useInstall } from "@/lib/pwa";
import { button } from "@/lib/ui";
import { Sheet } from "./Sheet";

/** A row on the home screen, until the app is installed: one tap where the browser allows it, otherwise the steps. */
export function InstallPrompt() {
  const { t } = useI18n();
  const { kind, install } = useInstall();
  const [steps, setSteps] = useState(false);
  if (kind === "none") return null;

  return (
    <>
      <button className="mb-2 flex min-h-12 w-full items-center gap-2 rounded-xl bg-white px-3 py-2" onClick={() => (kind === "prompt" ? void install() : setSteps(true))}>
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-mist text-ink-soft" aria-hidden><FontAwesomeIcon icon={faMobileScreenButton} /></span>
        <span className="flex min-w-0 flex-1 flex-col">
          <b className="text-sm font-semibold">{t.installApp}</b>
          <small className="text-meta text-ink-soft">{t.installBody}</small>
        </span>
        <FontAwesomeIcon icon={faChevronRight} className="text-xs text-ink-soft" aria-hidden />
      </button>
      {steps && (
        <Sheet title={t.installApp} onClose={() => setSteps(false)} footer={<button className={button("primary", { block: true })} onClick={() => setSteps(false)}>{t.gotIt}</button>}>
          <p className="py-2 text-base">{kind === "ios" ? t.iosInstallBody : t.installManualBody}</p>
        </Sheet>
      )}
    </>
  );
}
