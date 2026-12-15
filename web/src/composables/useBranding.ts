import { watchEffect, type Ref } from 'vue';
import { useTheme } from 'vuetify';
import { brandingCssVars, googleFontUrl, type Branding } from '@axon-viewer/shared';
import { uploadUrl } from '../api/viewerApi';

const DEFAULT_FAVICON = '/favicon.svg';

/** Setzt das Branding auf die ganze Seite: CSS-Variablen, Schrift, Favicon, Vuetify-Theme. */
export function useApplyBranding(branding: Ref<Branding>) {
  const theme = useTheme();
  watchEffect(() => {
    const b = branding.value;
    const root = document.documentElement;
    for (const [k, v] of Object.entries(brandingCssVars(b))) root.style.setProperty(k, v);

    const fontLink = document.getElementById('av-font') as HTMLLinkElement | null;
    const href = googleFontUrl(b.font);
    if (fontLink && href && fontLink.href !== href) fontLink.href = href;

    const icon = document.getElementById('av-favicon') as HTMLLinkElement | null;
    if (icon) icon.href = b.favicon ? uploadUrl(b.favicon) : DEFAULT_FAVICON;

    const colors = theme.themes.value.axon?.colors;
    if (colors) {
      colors.primary = b.primary;
      colors.secondary = b.hero;
      colors.background = b.bg;
    }
  });
}

/** Lädt eine Schrift für die Vorschau nach, ohne die Seite umzustellen. */
export function ensureFontLoaded(font: string) {
  const href = googleFontUrl(font);
  if (!href) return;
  const id = `av-font-${font.replace(/\s/g, '-')}`;
  if (document.getElementById(id)) return;
  const link = document.createElement('link');
  link.id = id;
  link.rel = 'stylesheet';
  link.href = href;
  document.head.appendChild(link);
}
