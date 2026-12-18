import { computed } from 'vue';
import { useQuery, type QueryClient } from '@tanstack/vue-query';
import { defaultConfig, publishProblems } from '@axon-viewer/shared';
import { viewerApi } from '../api/viewerApi';

export const PUBLIC_CONFIG_KEY = ['public-config'] as const;

const publicConfigQuery = {
  queryKey: PUBLIC_CONFIG_KEY,
  queryFn: ({ signal }: { signal: AbortSignal }) => viewerApi.getPublicConfig(signal),
  staleTime: 30_000,
};

/** Für Router-Wächter: einmal laden, danach aus dem Cache. */
export const ensurePublicConfig = (qc: QueryClient) => qc.ensureQueryData(publicConfigQuery);

/** Die gespeicherte Konfiguration. Ohne gespeicherte Fassung gelten die Werkseinstellungen. */
export function usePublicConfig() {
  const q = useQuery(publicConfigQuery);
  const config = computed(() => q.data.value?.config || defaultConfig());
  /** Server eingerichtet und gespeichert */
  const configured = computed(() => {
    const c = q.data.value?.config;
    return !!c && publishProblems(c).length === 0;
  });
  return { query: q, config, configured };
}
