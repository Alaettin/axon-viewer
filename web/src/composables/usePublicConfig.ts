import { computed, watchEffect } from 'vue';
import { useRoute } from 'vue-router';
import { useQuery, type QueryClient } from '@tanstack/vue-query';
import { defaultConfig, publishProblems } from '@axon-viewer/shared';
import { viewerApi } from '../api/viewerApi';
import { useAdminStore, useAuthStore } from '../di/inject';

export const PUBLIC_CONFIG_KEY = ['public-config'] as const;

const publicConfigQuery = {
  queryKey: PUBLIC_CONFIG_KEY,
  queryFn: ({ signal }: { signal: AbortSignal }) => viewerApi.getPublicConfig(signal),
  staleTime: 30_000,
};

/** Für Router-Wächter: einmal laden, danach aus dem Cache. */
export const ensurePublicConfig = (qc: QueryClient) => qc.ensureQueryData(publicConfigQuery);

/**
 * Die veröffentlichte Konfiguration. Ohne Veröffentlichung gelten die Werkseinstellungen.
 * Mit `?entwurf=1` sieht ein angemeldeter Admin stattdessen den Entwurf aus dem Backoffice.
 */
export function usePublicConfig() {
  const q = useQuery(publicConfigQuery);
  const route = useRoute();
  const auth = useAuthStore();
  const admin = useAdminStore();
  const draftPreview = computed(() => route.query.entwurf === '1' && auth.isAuthenticated.value);
  watchEffect(() => {
    if (draftPreview.value && !admin.draft.value && !admin.loading.value && !admin.error.value) void admin.load();
  });
  const config = computed(() => (draftPreview.value && admin.draft.value) || q.data.value?.config || defaultConfig());
  /** Server eingerichtet und veröffentlicht (in der Vorschau: Entwurf vollständig) */
  const configured = computed(() => {
    const c = draftPreview.value && admin.draft.value ? admin.draft.value : q.data.value?.config;
    return !!c && publishProblems(c).length === 0;
  });
  return { query: q, config, configured, draftPreview };
}
