import type { ConfigDocument, ViewerConfig } from '@axon-viewer/shared';
import { createHttpClient, type HttpClient } from './httpClient';

/** Öffentliche Aufrufe des eigenen Dienstes (ohne Anmeldung). */
const publicClient = createHttpClient({ baseUrl: '' });

export interface PublicConfig {
  config: ViewerConfig | null;
  publishedAt: string | null;
}

export const viewerApi = {
  getPublicConfig: (signal?: AbortSignal) => publicClient.get<PublicConfig>('/api/config', { signal }),
  login: (username: string, password: string) => publicClient.post<{ token: string }>('/api/auth/login', { username, password }),
};

export const uploadUrl = (name: string) => `/api/uploads/${encodeURIComponent(name)}`;

export type UploadSlot = 'logo' | 'logoDark' | 'favicon';

/** Aufrufe der Verwaltung; der Client trägt das Token. */
export function createAdminApi(http: HttpClient) {
  return {
    getConfig: (signal?: AbortSignal) => http.get<ConfigDocument>('/api/admin/config', { signal }),
    saveDraft: (cfg: ViewerConfig) => http.put<ConfigDocument>('/api/admin/config', cfg),
    publish: () => http.post<ConfigDocument>('/api/admin/publish'),
    upload: (slot: UploadSlot, file: File) => {
      const form = new FormData();
      form.append('file', file);
      return http.post<ConfigDocument>(`/api/admin/uploads/${slot}`, form);
    },
    removeUpload: (slot: UploadSlot) => http.del<ConfigDocument>(`/api/admin/uploads/${slot}`),
  };
}

export type AdminApi = ReturnType<typeof createAdminApi>;
