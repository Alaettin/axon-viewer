import { aasIdFor, base64Url, normalizeBaseUrl } from '@axon-viewer/shared';
import type { AssetAdministrationShell, Submodel, SubmodelElement } from '../domain/aasTypes';
import { createHttpClient, type RawResponse } from './httpClient';

/** Axon Core antwortet je Aufruf in 3 bis 25 s, daher großzügig. */
export const AAS_TIMEOUT_MS = 60_000;

export interface AasTarget {
  baseUrl: string;
  aasIdTemplate: string;
}

/** Lesender Zugriff auf eine Axon-Core-Instanz nach AAS Part 2. */
export function createAasApi(target: AasTarget) {
  const baseUrl = normalizeBaseUrl(target.baseUrl);
  const http = createHttpClient({ baseUrl, timeoutMs: AAS_TIMEOUT_MS });
  const submodelPath = (submodelId: string) => `/submodels/${base64Url(submodelId)}`;
  const elementPath = (submodelId: string, idShortPath: string) => `${submodelPath(submodelId)}/submodel-elements/${encodeURIComponent(idShortPath)}`;
  const shellPath = (itemId: string) => `/shells/${base64Url(aasIdFor(target.aasIdTemplate, itemId))}`;

  return {
    baseUrl,
    shellId: (itemId: string) => aasIdFor(target.aasIdTemplate, itemId),
    shellPath,
    description: (signal?: AbortSignal) => http.raw<{ profiles?: unknown[] }>('GET', '/description', undefined, { signal, timeoutMs: 15_000 }),
    shell: (itemId: string, signal?: AbortSignal) => http.raw<AssetAdministrationShell>('GET', shellPath(itemId), undefined, { signal }),
    submodel: (submodelId: string, signal?: AbortSignal) => http.raw<Submodel>('GET', submodelPath(submodelId), undefined, { signal }),
    /** Einzelnes Element; Listenindizes im Pfad werden mitkodiert ([0] → %5B0%5D). */
    submodelPath,
    elementPath,
    element: (submodelId: string, idShortPath: string, signal?: AbortSignal) =>
      http.raw<SubmodelElement>('GET', elementPath(submodelId, idShortPath), undefined, { signal }),
    thumbnailUrl: (itemId: string) => `${baseUrl}${shellPath(itemId)}/asset-information/thumbnail`,
    /** Vollständiges Paket mit allen Dateien. */
    aasx: (itemId: string) =>
      http.raw<Blob>('GET', `/serialization?aasIds=${base64Url(aasIdFor(target.aasIdTemplate, itemId))}`, undefined, {
        headers: { Accept: 'application/asset-administration-shell-package+xml' },
        timeoutMs: 120_000,
      }),
    submodelUrl: (submodelId: string) => `${baseUrl}${submodelPath(submodelId)}`,
  };
}

export type AasApi = ReturnType<typeof createAasApi>;
export type { RawResponse };
