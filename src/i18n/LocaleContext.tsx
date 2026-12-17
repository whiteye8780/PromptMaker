import React, { createContext, useContext } from "react";
import {
  ResolvedLocale,
  resolveLocale,
  TranslationKeys,
  TRANSLATIONS,
} from "@/i18n/translations";

interface LocaleContextValue {
  locale: ResolvedLocale;
  t: (key: TranslationKeys) => string;
}

const defaultLocale: ResolvedLocale = "ja";

const LocaleContext = createContext<LocaleContextValue>({
  locale: defaultLocale,
  t: (key) => TRANSLATIONS[defaultLocale][key],
});

export function LocaleProvider({
  preference,
  children,
}: {
  preference: string;
  children: React.ReactNode;
}) {
  const locale = resolveLocale(preference);
  const dict = TRANSLATIONS[locale] ?? TRANSLATIONS.en;
  const t = (key: TranslationKeys) => dict[key] ?? TRANSLATIONS.en[key] ?? key;

  return (
    <LocaleContext.Provider value={{ locale, t }}>
      {children}
    </LocaleContext.Provider>
  );
}

export function useI18n() {
  return useContext(LocaleContext);
}
