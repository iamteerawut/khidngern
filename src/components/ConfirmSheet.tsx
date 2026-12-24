"use client";

import { useI18n } from "@/lib/i18n";
import { button } from "@/lib/ui";
import { Sheet } from "./Sheet";

interface Props {
  title: string;
  message: string;
  confirmLabel: string;
  /** Destructive actions get a red confirm button. */
  danger?: boolean;
  onConfirm: () => void | Promise<void>;
  onClose: () => void;
}

/** In-app replacement for window.confirm. */
export function ConfirmSheet({ title, message, confirmLabel, danger, onConfirm, onClose }: Props) {
  const { t } = useI18n();
  return (
    <Sheet
      title={title}
      onClose={onClose}
      footer={
        <div className="flex gap-2.5">
          <button className={button("white", { grow: true })} autoFocus={danger} onClick={onClose}>{t.cancel}</button>
          <button className={button(danger ? "destructive" : "dark", { grow: true })} onClick={onConfirm}>{confirmLabel}</button>
        </div>
      }
    >
      <p className="mb-2 text-ink-soft">{message}</p>
    </Sheet>
  );
}
