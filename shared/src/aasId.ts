export const ITEM_ID_PLACEHOLDER = '{itemId}';

/** Setzt die Item-ID in die Vorlage der Schalenkennung ein. */
export function aasIdFor(template: string, itemId: string): string {
  return template.split(ITEM_ID_PLACEHOLDER).join(encodeURIComponent(itemId));
}

/** base64url ohne Auffüllzeichen, wie die AAS-API Kennungen im Pfad erwartet. */
export function base64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Base URL ohne abschließenden Schrägstrich. */
export function normalizeBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

/**
 * Vorschlag für die Vorlage der Schalenkennung. Bei Axon-Core-Instanzen trägt die Kennung den
 * Host des Viewers: aus https://rc.test.dti.neoception.dev wird
 * https://viewer-rc.test.dti.neoception.dev/aas?itemId={itemId}.
 */
export function suggestAasIdTemplate(baseUrl: string): string | null {
  let url: URL;
  try {
    url = new URL(normalizeBaseUrl(baseUrl));
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  return `${url.protocol}//viewer-${url.host}/aas?itemId=${ITEM_ID_PLACEHOLDER}`;
}

export function isValidHttpUrl(text: string): boolean {
  try {
    const u = new URL(text.trim());
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}
