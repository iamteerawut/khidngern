"use client";

import { useI18n } from "@/lib/i18n";
import { button, textInput } from "@/lib/ui";
import { Sheet } from "./Sheet";

interface Props {
  secret: string;
  onClose: () => void;
}

/** Shown when the clipboard is unavailable so the owner can copy the code by hand. */
export function OwnerCodeSheet({ secret, onClose }: Props) {
  const { t } = useI18n();
  return (
    <Sheet title={t.ownerCodeTitle} onClose={onClose} footer={<button type="button" className={button("primary", { block: true })} onClick={onClose}>{t.gotIt}</button>}>
      <p className="mb-3 text-ink-soft">{t.couldntCopyCode}</p>
      <input className={textInput} readOnly value={secret} onFocus={(e) => e.currentTarget.select()} />
      <p className="mt-2 text-meta text-ink-soft">{t.ownerCodeHint}</p>
    </Sheet>
  );
}
