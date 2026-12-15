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

export interface HttpClientOptions {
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
    try {
      const res = await fetch(url, { method, headers, body: payload, signal: ctrl.signal });
      const contentType = res.headers.get('content-type') ?? '';
      const buf = await res.arrayBuffer();
      const elapsed = Math.round(performance.now() - started);
      let data: unknown = null;
      if (ro.responseType === 'blob' && res.ok) data = new Blob([buf], { type: contentType });
      else if (buf.byteLength) {
        const text = new TextDecoder().decode(buf);
        data = contentType.includes('json') ? JSON.parse(text) : text;
      }
      if (!res.ok) {
        if (res.status === 401) opts.onUnauthorized?.();
        throw new HttpError(res.status, url, data);
      }
      return { data: data as T, status: res.status, bytes: buf.byteLength, ms: elapsed, contentType };
    } catch (e) {
      if (ctrl.signal.aborted && ctrl.signal.reason instanceof TimeoutError) throw ctrl.signal.reason;
      throw e;
    } finally {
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
