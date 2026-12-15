import { computed, type Ref } from 'vue';
import { useQueries, useQuery } from '@tanstack/vue-query';
import { createAasApi, type RawResponse } from '../api/aasApi';
import { isNotFound } from '../domain/aasErrors';
import type { Submodel } from '../domain/aasTypes';
import { usePublicConfig } from './usePublicConfig';

export interface SubmodelResult {
  id: string;
  raw?: RawResponse<Submodel>;
  error?: Error;
  loading: boolean;
}

/**
 * Lädt die Verwaltungsschale zu einer Item-ID und danach alle Teilmodelle parallel.
 * Die Teilmodelle kommen einzeln an; Ansichten zeigen, was schon da ist.
 */
export function useAsset(itemId: Ref<string>) {
  const { config, configured, query: configQuery } = usePublicConfig();
  const api = computed(() => (configured.value ? createAasApi(config.value.server) : null));

  const shellQuery = useQuery({
    queryKey: computed(() => ['shell', api.value?.baseUrl, config.value.server.aasIdTemplate, itemId.value]),
    queryFn: ({ signal }) => api.value!.shell(itemId.value, signal),
    enabled: computed(() => !!api.value && !!itemId.value),
  });

  const submodelIds = computed(() =>
    (shellQuery.data.value?.data.submodels ?? [])
      .map((ref) => ref.keys?.find((k) => k.type === 'Submodel')?.value ?? ref.keys?.[0]?.value)
      .filter((id): id is string => !!id),
  );

  const submodelQueries = useQueries({
    queries: computed(() =>
      submodelIds.value.map((id) => ({
        queryKey: ['submodel', api.value?.baseUrl, id],
        queryFn: ({ signal }: { signal: AbortSignal }) => api.value!.submodel(id, signal),
        enabled: !!api.value,
      })),
    ),
  });

  const results = computed<SubmodelResult[]>(() =>
    submodelIds.value.map((id, i) => {
      const q = submodelQueries.value[i];
      return { id, raw: q?.data, error: (q?.error as Error | null) ?? undefined, loading: !!q?.isPending && !q?.error };
    }),
  );

  /** Geladene Teilmodelle in der Reihenfolge der Schale */
  const submodels = computed(() => results.value.flatMap((r) => (r.raw ? [r.raw.data] : [])));
  const progress = computed(() => ({
    total: results.value.length,
    done: results.value.filter((r) => !r.loading).length,
    failed: results.value.filter((r) => r.error).length,
  }));

  const descriptionQuery = useQuery({
    queryKey: computed(() => ['description', api.value?.baseUrl]),
    queryFn: ({ signal }) => api.value!.description(signal),
    enabled: computed(() => !!api.value),
    staleTime: 60_000,
  });

  const state = computed<'config' | 'not-configured' | 'loading' | 'not-found' | 'error' | 'ready'>(() => {
    if (configQuery.isPending.value) return 'config';
    if (!configured.value) return 'not-configured';
    const err = shellQuery.error.value;
    if (isNotFound(err)) return 'not-found';
    if (err) return 'error';
    if (!shellQuery.data.value) return 'loading';
    return 'ready';
  });

  const thumbnailUrl = computed(() =>
    api.value && shellQuery.data.value?.data.assetInformation?.defaultThumbnail ? api.value.thumbnailUrl(itemId.value) : undefined,
  );

  return {
    config,
    api,
    state,
    shellQuery,
    shell: computed(() => shellQuery.data.value?.data),
    results,
    submodels,
    progress,
    descriptionQuery,
    online: computed(() => (descriptionQuery.isSuccess.value ? true : descriptionQuery.isError.value ? false : null)),
    thumbnailUrl,
  };
}

export type AssetState = ReturnType<typeof useAsset>;
