import 'vuetify/styles';
import { createVuetify } from 'vuetify';
import { aliases, mdi } from 'vuetify/iconsets/mdi-svg';
import { createVueI18nAdapter } from 'vuetify/locale/adapters/vue-i18n';
import { useI18n } from 'vue-i18n';
import { i18n } from './i18n';

/**
 * Farben aus dem Neoception Design System. Die Branding-Farben des Viewers setzt
 * useBranding zur Laufzeit; hier stehen die Werte der AXON-Vorlage.
 */
export const vuetify = createVuetify({
  icons: { defaultSet: 'mdi', aliases, sets: { mdi } },
  // Vuetifys Adapter erwartet I18n mit locale: string; unseres kennt nur 'de' | 'en'. Laufzeitgleich.
  locale: { adapter: createVueI18nAdapter({ i18n: i18n as unknown as Parameters<typeof createVueI18nAdapter>[0]['i18n'], useI18n }) },
  theme: {
    defaultTheme: 'axon',
    themes: {
      axon: {
        dark: false,
        colors: {
          primary: '#00A587',
          secondary: '#1C5DB3',
          background: '#EFEFEF',
          surface: '#FFFFFF',
          'on-surface': '#1B1D26',
          'on-background': '#1B1D26',
          error: '#C93C3C',
          warning: '#F77039',
          success: '#00A587',
          info: '#1C5DB3',
        },
      },
    },
  },
  defaults: {
    global: { ripple: false },
    VBtn: { variant: 'flat', rounded: 'pill', elevation: 0 },
    VTextField: { variant: 'outlined', density: 'comfortable', rounded: 0, hideDetails: 'auto', color: 'secondary' },
    VSelect: { variant: 'outlined', density: 'comfortable', rounded: 0, hideDetails: 'auto', color: 'secondary' },
    VSwitch: { color: 'primary', inset: true, hideDetails: true, density: 'compact' },
    VCard: { rounded: 0, elevation: 0 },
    VSnackbar: { rounded: 0, location: 'bottom right' },
  },
});
