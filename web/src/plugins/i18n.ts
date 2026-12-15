import { createI18n } from 'vue-i18n';
import de from '../locales/de';
import en from '../locales/en';

export type MessageSchema = typeof de;

function browserLocale(): 'de' | 'en' {
  const lang = (navigator.languages?.[0] ?? navigator.language ?? 'de').slice(0, 2).toLowerCase();
  return lang === 'de' ? 'de' : lang === 'en' ? 'en' : 'de';
}

export const i18n = createI18n({
  legacy: false,
  locale: browserLocale(),
  fallbackLocale: 'de',
  messages: { de, en },
  datetimeFormats: {
    de: { short: { dateStyle: 'medium', timeStyle: 'short' } },
    en: { short: { dateStyle: 'medium', timeStyle: 'short' } },
  },
});
