import { createI18n } from 'vue-i18n';
import de from '../locales/de';
import en from '../locales/en';

export type MessageSchema = typeof de;
export const LOCALES = ['de', 'en'] as const;
export type AppLocale = (typeof LOCALES)[number];
const STORAGE_KEY = 'av-locale';

function isLocale(v: unknown): v is AppLocale {
  return v === 'de' || v === 'en';
}

/** Gemerkte Wahl, sonst die Browsersprache, wenn sie Deutsch oder Englisch ist, sonst Englisch. */
export function initialLocale(stored: string | null, languages: readonly string[]): AppLocale {
  if (isLocale(stored)) return stored;
  for (const l of languages) {
    const lang = l.slice(0, 2).toLowerCase();
    if (isLocale(lang)) return lang;
  }
  return 'en';
}

function readStored(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export const i18n = createI18n({
  legacy: false,
  locale: initialLocale(readStored(), navigator.languages ?? [navigator.language]),
  fallbackLocale: 'en',
  messages: { de, en },
  datetimeFormats: {
    de: { short: { dateStyle: 'medium', timeStyle: 'short' } },
    en: { short: { dateStyle: 'medium', timeStyle: 'short' } },
  },
});

/** Wechselt die Sprache der Oberfläche und merkt sie sich. AAS-Inhalte folgen über pickLang. */
export function setLocale(locale: AppLocale): void {
  i18n.global.locale.value = locale;
  document.documentElement.lang = locale;
  try {
    localStorage.setItem(STORAGE_KEY, locale);
  } catch {
    // privater Modus: nur für diese Sitzung
  }
}
