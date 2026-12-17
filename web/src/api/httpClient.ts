/** Gemeinsamer HTTP-Client für den eigenen Dienst und für Axon Core. */

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly url: string,
    readonly body: unknown,
  ) {
    super(HttpError.messageOf(status, body));
  }

  /** eigener Dienst: { error }, Axon Core: { Message } */
  static messageOf(status: number, body: unknown): string {
    const b = body as { error?: unknown; Message?: unknown } | null;
    const text = typeof b === 'object' && b ? (b.error ?? b.Message) : undefined;
    return text ? `HTTP ${status}: ${String(text)}` : `HTTP ${status}`;
  }
}

export class TimeoutError extends Error {
  constructor(readonly url: string, readonly ms: number) {
    super(`Zeitüberschreitung nach ${Math.round(ms / 1000)} s`);
  }
}

export interface RawResponse<T> {
  data: T;
  status: number;
  bytes: number;
  ms: number;
  contentType: string;
}

/** Ein abgeschlossener Aufruf, für das Aufrufprotokoll. */
export interface CallRecord {
  method: string;
  url: string;
  path: string;
  /** HTTP-Status; 0 bei Abbruch, Zeitüberschreitung oder Netzfehler */
  status: number;
  ms: number;
  bytes: number;
  reason?: string;
  error?: string;
  /** Content-Type der Antwort, leer ohne Antwort */
  contentType?: string;
  /** Antwort als Text, gekürzt auf PREVIEW_MAX Zeichen; fehlt bei Binärdaten */
  preview?: string;
}

/** Länge der Antwortvorschau im Aufrufprotokoll */
export const PREVIEW_MAX = 4000;

export interface HttpClientOptions {
  /** wird nach jedem Aufruf gerufen, auch bei Fehlern */
  onCall?: (rec: CallRecord) => void;
  baseUrl: string;
  /** liefert das Token für den Authorization-Kopf */
  getToken?: () => string | null;
  /** wird bei 401 gerufen, z. B. zum Abmelden */
  onUnauthorized?: () => void;
  timeoutMs?: number;
}

export interface RequestOptions {
  signal?: AbortSignal;
  headers?: Record<string, string>;
  timeoutMs?: number;
  /** Antwort als Blob statt JSON oder Text, z. B. für Pakete und Bilder */
  responseType?: 'blob';
  /** Anlass des Aufrufs, nur fürs Aufrufprotokoll */
  reason?: string;
}

export type HttpClient = ReturnType<typeof createHttpClient>;

export function createHttpClient(opts: HttpClientOptions) {
  const timeoutDefault = opts.timeoutMs ?? 30_000;

  async function request<T>(method: string, path: string, body?: BodyInit | object, ro: RequestOptions = {}): Promise<RawResponse<T>> {
    const url = `${opts.baseUrl}${path}`;
    const headers: Record<string, string> = { Accept: 'application/json', ...ro.headers };
    const token = opts.getToken?.();
    if (token) headers.Authorization = `Bearer ${token}`;
    let payload: BodyInit | undefined;
    if (body instanceof FormData || typeof body === 'string' || body instanceof Blob) payload = body;
    else if (body !== undefined) {
      payload = JSON.stringify(body);
      headers['Content-Type'] = 'application/json';
    }

    const ms = ro.timeoutMs ?? timeoutDefault;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(new TimeoutError(url, ms)), ms);
    const onAbort = () => ctrl.abort(ro.signal?.reason);
    ro.signal?.addEventListener('abort', onAbort);
    const started = performance.now();
    let status = 0;
    let bytes = 0;
    let failure: string | undefined;
    let contentType = '';
    let preview: string | undefined;
    try {
      const res = await fetch(url, { method, headers, body: payload, signal: ctrl.signal });
      status = res.status;
      contentType = res.headers.get('content-type') ?? '';
      const buf = await res.arrayBuffer();
      bytes = buf.byteLength;
      const elapsed = Math.round(performance.now() - started);
      let data: unknown = null;
      if (ro.responseType === 'blob' && res.ok) data = new Blob([buf], { type: contentType });
      else if (buf.byteLength) {
        const text = new TextDecoder().decode(buf);
        preview = text.length > PREVIEW_MAX ? text.slice(0, PREVIEW_MAX) : text;
        data = contentType.includes('json') ? JSON.parse(text) : text;
      }
      if (!res.ok) {
        if (res.status === 401) opts.onUnauthorized?.();
        throw new HttpError(res.status, url, data);
      }
      return { data: data as T, status: res.status, bytes: buf.byteLength, ms: elapsed, contentType };
    } catch (e) {
      const err = ctrl.signal.aborted && ctrl.signal.reason instanceof TimeoutError ? ctrl.signal.reason : e;
      failure = err instanceof Error ? err.message : String(err);
      throw err;
    } finally {
      opts.onCall?.({ method, url, path, status, ms: Math.round(performance.now() - started), bytes, reason: ro.reason, error: failure, contentType, preview });
      clearTimeout(timer);
      ro.signal?.removeEventListener('abort', onAbort);
    }
  }

  return {
    raw: request,
    get: async <T>(path: string, ro?: RequestOptions) => (await request<T>('GET', path, undefined, ro)).data,
    post: async <T>(path: string, body?: BodyInit | object, ro?: RequestOptions) => (await request<T>('POST', path, body, ro)).data,
    put: async <T>(path: string, body?: BodyInit | object, ro?: RequestOptions) => (await request<T>('PUT', path, body, ro)).data,
    del: async <T>(path: string, ro?: RequestOptions) => (await request<T>('DELETE', path, undefined, ro)).data,
  };
}
