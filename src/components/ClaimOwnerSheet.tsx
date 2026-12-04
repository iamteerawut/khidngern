"use client";

import { useState } from "react";
import { useI18n } from "@/lib/i18n";
import { button, fieldLabel, textInput } from "@/lib/ui";
import { Sheet } from "./Sheet";

interface Props {
  onClaim: (secret: string) => Promise<boolean>;
  onClose: () => void;
}

/** Guest enters the owner code to unlock editing on this phone. */
export function ClaimOwnerSheet({ onClaim, onClose }: Props) {
  const { t } = useI18n();
  const [secret, setSecret] = useState("");
  const [wrong, setWrong] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const code = secret.trim();
    if (!code || busy) return;
    setBusy(true);
    const ok = await onClaim(code);
    setBusy(false);
    if (ok) onClose();
    else setWrong(true);
  };

  return (
    <Sheet
      title={t.enterOwnerCode}
      onClose={onClose}
      footer={
        <button type="button" className={button("primary", { block: true })} disabled={busy || !secret.trim()} onClick={() => void submit()}>
          {t.claimOwner}
        </button>
      }
    >
      <p className="mb-3 text-ink-soft">{t.ownerCodeHint}</p>
      <label className={fieldLabel} htmlFor="owner-code">{t.ownerCodeTitle}</label>
      <input
        id="owner-code"
        className={textInput}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="none"
        spellCheck={false}
        placeholder={t.ownerCodePlaceholder}
        value={secret}
        onChange={(e) => { setSecret(e.target.value); setWrong(false); }}
        onKeyDown={(e) => e.key === "Enter" && void submit()}
      />
      {wrong && <p className="mt-2 text-sm text-signal">{t.ownerCodeWrong}</p>}
    </Sheet>
  );
}
