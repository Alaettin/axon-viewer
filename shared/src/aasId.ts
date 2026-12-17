/** Kennungen eines Items nach dem Schema von Axon Core (DTI). */
export interface DtiIds {
  /** ID-Domain + / + Item-ID */
  assetId: string;
  /** ID-Domain + /aas?itemId= + Item-ID */
  aasId: string;
  /** ID-Domain + /sm/ProductChangeNotifications?itemId= + Item-ID */
  submodelId: string;
  /** Kennung des digitalen Produktpasses: die AAS-ID mit „dpp“ statt „aas“ im Pfad */
  dppId: string;
}

/**
 * Wirksame ID-Domain ohne abschließenden Schrägstrich. Leer heißt: dieser Viewer läuft unter der
 * Domain, aus der Axon Core die Kennungen bildet (Ablösung des alten Viewers), also die eigene Herkunft.
 */
export function resolveIdDomain(idDomain: string, origin: string): string {
  return normalizeBaseUrl(idDomain.trim() || origin);
}

/** Bildet Asset-ID, AAS-ID und Teilmodell-ID aus ID-Domain und Item-ID. */
export function dtiIds(idDomain: string, itemId: string): DtiIds {
  const d = normalizeBaseUrl(idDomain);
  const id = encodeURIComponent(itemId);
  return {
    assetId: `${d}/${id}`,
    aasId: `${d}/aas?itemId=${id}`,
    submodelId: `${d}/sm/ProductChangeNotifications?itemId=${id}`,
    dppId: `${d}/dpp?itemId=${id}`,
  };
}

/** Ältere Konfigurationen hatten eine Vorlage wie https://viewer-…/aas?itemId={itemId}; daraus die Domain. */
export function idDomainFromTemplate(template: string): string {
  const t = template.trim();
  if (!t) return '';
  const m = /^(.*?)\/aas\?itemId=\{itemId\}$/.exec(t);
  if (m) return m[1]!;
  try {
    return new URL(t.replace('{itemId}', 'x')).origin;
  } catch {
    return '';
  }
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

export function isValidHttpUrl(text: string): boolean {
  try {
    const u = new URL(text.trim());
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}
