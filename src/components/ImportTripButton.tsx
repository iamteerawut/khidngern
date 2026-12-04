"use client";

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faFileArrowUp } from "@fortawesome/free-solid-svg-icons";
import { useI18n } from "@/lib/i18n";
import { useToast } from "@/lib/toast";
import { parseTripJson } from "@/lib/trip-json";
import type { Trip } from "@/lib/types";
import { cx } from "@/lib/ui";

interface Props {
  className: string;
  onPick: (trip: Trip) => void;
}

/** Opens the system file picker and hands a valid trip backup to `onPick`. */
export function ImportTripButton({ className, onPick }: Props) {
  const { t } = useI18n();
  const toast = useToast();

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    const parsed = parseTripJson(await file.text());
    if (!parsed.ok) {
      toast(parsed.error === "unsupportedVersion" ? t.importUnsupported : t.importInvalid);
      return;
    }
    onPick(parsed.trip);
  };

  return (
    <label className={cx(className, "cursor-pointer")}>
      <input
        type="file"
        name="tripBackup"
        accept="application/json,.json"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          void onFile(file);
        }}
      />
      <FontAwesomeIcon icon={faFileArrowUp} /> {t.importTrip}
    </label>
  );
}
