import { base64Url, isNotFoundResponse, normalizeBaseUrl, type AssetAdministrationShell, type Submodel } from '@axon-viewer/shared';

/** Axon Core antwortet je Aufruf in 1 bis 25 s, daher großzügig wie im Viewer. */
export const AXON_TIMEOUT_MS = 60_000;

export type FetchImpl = (url: string, init: { headers: Record<string, string>; signal: AbortSignal }) => Promise<Response>;

/** Fehler beim Lesen aus Axon Core: das Produkt gibt es nicht, oder Axon antwortet nicht brauchbar. */
export class AxonError extends Error {
  constructor(
    readonly kind: 'notFound' | 'upstream',
    message: string,
  ) {
    super(message);
  }
}

/** Lesender Zugriff auf Axon Core vom Server aus, nur was die DPP-API braucht. */
export function createAxonClient(baseUrlRaw: string, fetchImpl: FetchImpl, timeoutMs = AXON_TIMEOUT_MS) {
  const baseUrl = normalizeBaseUrl(baseUrlRaw);

  async function get<T>(path: string): Promise<T> {
    const url = `${baseUrl}${path}`;
    let res: Response;
    try {
      res = await fetchImpl(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(timeoutMs) });
    } catch (e) {
      const timeout = e instanceof Error && (e.name === 'TimeoutError' || e.name === 'AbortError');
      throw new AxonError('upstream', timeout ? 'The AAS server did not answer in time.' : 'The AAS server is not reachable.');
    }
    const text = await res.text();
    let body: unknown = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = text;
    }
    if (res.ok) {
      if (body === null || typeof body !== 'object') throw new AxonError('upstream', `The AAS server answered ${res.status} without JSON.`);
      return body as T;
    }
    if (isNotFoundResponse(res.status, body)) throw new AxonError('notFound', 'Product not found.');
    throw new AxonError('upstream', `The AAS server answered ${res.status}.`);
  }

  return {
    baseUrl,
    shell: (shellId: string) => get<AssetAdministrationShell>(`/shells/${base64Url(shellId)}`),
    submodel: (submodelId: string) => get<Submodel>(`/submodels/${base64Url(submodelId)}`),
  };
}

export type AxonClient = ReturnType<typeof createAxonClient>;
