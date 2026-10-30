"use client";

import { useI18n, type Locale } from "@/lib/i18n";
import { Segmented } from "./Segmented";

const OPTIONS: { id: Locale; label: string }[] = [
  { id: "th", label: "ไทย" },
  { id: "en", label: "EN" },
];

export function LangToggle() {
  const { locale, setLocale, t } = useI18n();
  return <Segmented options={OPTIONS} value={locale} onChange={setLocale} label={t.language} />;
}
