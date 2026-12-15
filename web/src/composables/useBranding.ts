import { watchEffect, type Ref } from 'vue';
import { useTheme } from 'vuetify';
import { brandingCssVars, brandingWeights, googleFontUrl, type Branding } from '@axon-viewer/shared';
import { uploadUrl } from '../api/viewerApi';

const DEFAULT_FAVICON = '/favicon.svg';

/** Hält genau die Schrift-Links der Seite vor, die das Branding braucht (Überschrift und Text). */
function setPageFonts(b: Branding) {
  const wanted = Object.entries(brandingWeights(b))
    .map(([font, ws]) => googleFontUrl(font, ws))
    .filter((u): u is string => !!u);
  const present = [...document.querySelectorAll<HTMLLinkElement>('link[data-av-font]')];
  for (const l of present) if (!wanted.includes(l.href)) l.remove();
  for (const href of wanted) {
    if (present.some((l) => l.href === href && l.isConnected)) continue;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.dataset.avFont = '';
    link.href = href;
    document.head.appendChild(link);
  }
}

/** Setzt das Branding auf die ganze Seite: CSS-Variablen, Schriften, Favicon, Vuetify-Theme. */
export function useApplyBranding(branding: Ref<Branding>) {
  const theme = useTheme();
  watchEffect(() => {
    const b = branding.value;
    const root = document.documentElement;
    for (const [k, v] of Object.entries(brandingCssVars(b))) root.style.setProperty(k, v);

    setPageFonts(b);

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

/** Lädt eine Schrift für Vorschau oder Auswahlliste nach, ohne die Seite umzustellen. */
export function ensureFontLoaded(font: string, weights?: readonly string[]) {
  const href = googleFontUrl(font, weights);
  if (!href) return;
  const id = `av-font-${font.replace(/\s/g, '-')}-${(weights ?? []).join('-')}`;
  if (document.getElementById(id)) return;
  const link = document.createElement('link');
  link.id = id;
  link.rel = 'stylesheet';
  link.href = href;
  document.head.appendChild(link);
}
