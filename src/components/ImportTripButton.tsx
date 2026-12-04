"use client";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faClipboard } from "@fortawesome/free-solid-svg-icons";
import { useState } from "react";
import { useI18n } from "@/lib/i18n";
import { useToast } from "@/lib/toast";
import { parseTripJson } from "@/lib/trip-json";
import type { Trip } from "@/lib/types";
import { button, textInput } from "@/lib/ui";
import { Sheet } from "./Sheet";

interface Props {
  className: string;
  onPick: (trip: Trip) => void;
}

const looksLikePayload = (text: string) => {
  const t = text.trim();
  return t.startsWith("{") || (t.length > 40 && /^[A-Za-z0-9+/=\s_-]+$/.test(t));
};

async function clipboardText() {
  try {
    return await navigator.clipboard.readText();
  } catch {
    return "";
  }
}

/** Paste trip JSON (from a chat, etc.). Tries the clipboard first; otherwise a paste sheet. */
export function ImportTripButton({ className, onPick }: Props) {
  const { t } = useI18n();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");

  const fail = (error: "unsupportedVersion" | string) => {
    toast(error === "unsupportedVersion" ? t.importUnsupported : t.importInvalid);
  };

  const apply = (text: string) => {
    const parsed = parseTripJson(text);
    if (!parsed.ok) {
      fail(parsed.error);
      return false;
    }
    onPick(parsed.trip);
    return true;
  };

  const openSheet = async () => {
    const clip = await clipboardText();
    if (clip.trim()) {
      const parsed = parseTripJson(clip);
      if (parsed.ok) {
        onPick(parsed.trip);
        return;
      }
    }
    setDraft(looksLikePayload(clip) ? clip : "");
    setOpen(true);
  };

  return (
    <>
      <button type="button" className={className} onClick={() => void openSheet()}>
        <FontAwesomeIcon icon={faClipboard} /> {t.importTrip}
      </button>
      {open && (
        <Sheet
          title={t.importTrip}
          onClose={() => setOpen(false)}
          footer={
            <button
              type="button"
              className={button("primary", { block: true })}
              disabled={!draft.trim()}
              onClick={() => {
                if (apply(draft)) setOpen(false);
              }}
            >
              {t.importTrip}
            </button>
          }
        >
          <p className="mb-2 text-sm text-ink-soft">{t.importPasteHint}</p>
          <textarea
            className={`${textInput} min-h-44 resize-y font-mono text-sm`}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={t.importPastePlaceholder}
            spellCheck={false}
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete="off"
            autoFocus
            aria-label={t.importPasteHint}
          />
        </Sheet>
      )}
    </>
  );
}
