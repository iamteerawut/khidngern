"use client";

import { createContext, useContext, useEffect, useSyncExternalStore, type ReactNode } from "react";
import { createStore, type Codec } from "../storage/persistent";
import { en, type Dict } from "./en";
import { th } from "./th";

export type Locale = "th" | "en";

const DICTS: Record<Locale, Dict> = { th, en };

interface I18n {
  locale: Locale;
  t: Dict;
  setLocale: (l: Locale) => void;
}

const Ctx = createContext<I18n | null>(null);

const raw: Codec<Locale | null> = { parse: (v) => (v === "th" || v === "en" ? v : null), stringify: (v) => v ?? "" };
const store = createStore<Locale | null>("khidngern.locale", null, raw);

const detect = (): Locale => store.get() ?? (navigator.language.toLowerCase().startsWith("th") ? "th" : "en");
// null on the server: the locale is only known in the browser.
const serverLocale = (): Locale | null => null;

export function I18nProvider({ children }: { children: ReactNode }) {
  const locale = useSyncExternalStore<Locale | null>(store.subscribe, detect, serverLocale);

  useEffect(() => {
    if (locale) document.documentElement.lang = locale;
  }, [locale]);

  // Hide the first frame so English users don't see a flash of Thai.
  return (
    <Ctx.Provider value={{ locale: locale ?? "th", t: DICTS[locale ?? "th"], setLocale: store.set }}>
      <div style={{ visibility: locale ? "visible" : "hidden" }}>{children}</div>
    </Ctx.Provider>
  );
}

export function useI18n() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useI18n must be used inside <I18nProvider>");
  return v;
}

export { expenseName } from "./expense-name";
