import { FONTS, SYSTEM_FONTS } from '@axon-viewer/shared';

export interface FontInfo {
  family: string;
  category: string;
  /** vorhandene aufrechte Schnitte, z. B. ['400', '700'] */
  weights: string[];
}

const METADATA_URL = 'https://fonts.google.com/metadata/fonts';
const ALL = ['300', '400', '500', '600', '700', '800', '900'];

/** Rückfall ohne Netz: die feste Liste mit allen Gewichten. */
export function fallbackFonts(): FontInfo[] {
  return FONTS.map((family) => ({ family, category: SYSTEM_FONTS.includes(family) ? 'System' : 'Sans Serif', weights: ALL }));
}

/**
 * Liest die öffentliche Metadatei von Google Fonts (ohne Schlüssel). Sie beginnt teils mit
 * dem Schutzpräfix `)]}'`. Behalten werden nur Familie, Kategorie und aufrechte Gewichte.
 */
export function parseGoogleFontsMetadata(text: string): FontInfo[] {
  const json = JSON.parse(text.replace(/^\)\]\}'\s*/, '')) as {
    familyMetadataList?: { family?: string; category?: string; fonts?: Record<string, unknown> }[];
  };
  const out: FontInfo[] = [];
  for (const f of json.familyMetadataList ?? []) {
    if (!f.family || !/^[A-Za-z0-9][A-Za-z0-9 ]{1,59}$/.test(f.family)) continue;
    const weights = Object.keys(f.fonts ?? {})
      .filter((k) => /^\d{3}$/.test(k))
      .sort();
    if (weights.length) out.push({ family: f.family, category: f.category ?? '', weights });
  }
  for (const s of SYSTEM_FONTS) if (!out.some((f) => f.family === s)) out.push({ family: s, category: 'System', weights: ['400', '700'] });
  return out.sort((a, b) => a.family.localeCompare(b.family));
}

export type FontSource = () => Promise<string>;

export const googleFontSource: FontSource = async () => {
  const res = await fetch(METADATA_URL, { signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`Google Fonts ${res.status}`);
  return res.text();
};

/** Holt die Liste einmal je Prozess; ein Fehler fällt auf die feste Liste zurück und wird beim nächsten Aufruf neu versucht. */
export function createFontCatalog(source: FontSource) {
  let cached: FontInfo[] | null = null;
  return async (): Promise<{ fonts: FontInfo[]; complete: boolean }> => {
    if (cached) return { fonts: cached, complete: true };
    try {
      cached = parseGoogleFontsMetadata(await source());
      return { fonts: cached, complete: true };
    } catch {
      return { fonts: fallbackFonts(), complete: false };
    }
  };
}
