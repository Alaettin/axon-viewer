import { base64Url, dtiIds, normalizeBaseUrl, resolveIdDomain } from '@axon-viewer/shared';
import type { AssetAdministrationShell, Submodel, SubmodelElement } from '../domain/aasTypes';
import { isNotFound } from '../domain/aasErrors';
import { createHttpClient, type RawResponse } from './httpClient';
import { logCall } from '../stores/callLog';

/** Axon Core antwortet je Aufruf in 3 bis 25 s, daher großzügig. */
export const AAS_TIMEOUT_MS = 60_000;

/**
 * Antwort des Thumbnail-Aufrufs als Bild, sonst null. Axon Core antwortet auch bei
 * angegebenem defaultThumbnail oft mit 204 ohne Inhalt; das ist kein Fehler, sondern kein Bild.
 */
export function asThumbnail(res: RawResponse<Blob | null>): Blob | null {
  if (!res.bytes || !res.data) return null;
  return res.contentType.toLowerCase().startsWith('image/') ? res.data : null;
}

export interface AasTarget {
  baseUrl: string;
  /** Leer: eigene Adresse des Viewers, siehe resolveIdDomain. */
  idDomain: string;
}

/** Lesender Zugriff auf eine Axon-Core-Instanz nach AAS Part 2. */
export function createAasApi(target: AasTarget) {
  const baseUrl = normalizeBaseUrl(target.baseUrl);
  const http = createHttpClient({ baseUrl, timeoutMs: AAS_TIMEOUT_MS, onCall: logCall });
  const submodelPath = (submodelId: string) => `/submodels/${base64Url(submodelId)}`;
  const elementPath = (submodelId: string, idShortPath: string) => `${submodelPath(submodelId)}/submodel-elements/${encodeURIComponent(idShortPath)}`;
  const idDomain = resolveIdDomain(target.idDomain, globalThis.location?.origin ?? '');
  const shellId = (itemId: string) => dtiIds(idDomain, itemId).aasId;
  const shellPath = (itemId: string) => `/shells/${base64Url(shellId(itemId))}`;

  return {
    baseUrl,
    shellId,
    shellPath,
    description: (signal?: AbortSignal) => http.raw<{ profiles?: unknown[] }>('GET', '/description', undefined, { signal, timeoutMs: 15_000, reason: 'Erreichbarkeit' }),
    shell: (itemId: string, signal?: AbortSignal) => http.raw<AssetAdministrationShell>('GET', shellPath(itemId), undefined, { signal, reason: 'Verwaltungsschale' }),
    /** reason: Anlass fürs Aufrufprotokoll, z. B. „Kopfquelle“ oder „Kachel aufgeklappt“ */
    submodel: (submodelId: string, signal?: AbortSignal, reason = 'Teilmodell') => http.raw<Submodel>('GET', submodelPath(submodelId), undefined, { signal, reason }),
    /** Einzelnes Element; Listenindizes im Pfad werden mitkodiert ([0] → %5B0%5D). */
    submodelPath,
    elementPath,
    element: (submodelId: string, idShortPath: string, signal?: AbortSignal) =>
      http.raw<SubmodelElement>('GET', elementPath(submodelId, idShortPath), undefined, { signal, reason: 'Element-Rohdaten' }),
    /** Vorschaubild der Schale; null, wenn der Server keins liefert. */
    thumbnail: async (itemId: string, signal?: AbortSignal): Promise<Blob | null> => {
      try {
        const res = await http.raw<Blob | null>('GET', `${shellPath(itemId)}/asset-information/thumbnail`, undefined, {
          signal,
          headers: { Accept: 'image/*' },
          responseType: 'blob',
          reason: 'Vorschaubild',
        });
        return asThumbnail(res);
      } catch (e) {
        if (isNotFound(e)) return null;
        throw e;
      }
    },
    /** Vollständiges Paket mit allen Dateien. */
    aasx: (itemId: string) =>
      http.raw<Blob>('GET', `/serialization?aasIds=${base64Url(shellId(itemId))}`, undefined, {
        headers: { Accept: 'application/asset-administration-shell-package+xml' },
        responseType: 'blob',
        timeoutMs: 120_000,
        reason: 'AASX-Download',
      }),
    submodelUrl: (submodelId: string) => `${baseUrl}${submodelPath(submodelId)}`,
    /** Datei eines Elements als Bild, z. B. das Firmenlogo; null, wenn die Adresse nicht auf diesen Server zeigt oder kein Bild kommt. */
    image: async (url: string, reason: string, signal?: AbortSignal): Promise<Blob | null> => {
      if (!url.startsWith(`${baseUrl}/`)) return null;
      const res = await http.raw<Blob | null>('GET', url.slice(baseUrl.length), undefined, { signal, responseType: 'blob', headers: { Accept: 'image/*' }, reason });
      return asThumbnail(res);
    },
  };
}

export type AasApi = ReturnType<typeof createAasApi>;
export type { RawResponse };
