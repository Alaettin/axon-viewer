import { computed, onScopeDispose, ref, watch, type Ref } from 'vue';
import { useQueries, useQuery } from '@tanstack/vue-query';
import { createAasApi, type RawResponse } from '../api/aasApi';
import { isNotFound } from '../domain/aasErrors';
import type { Submodel } from '../domain/aasTypes';
import { headerUses, hintFor, type SubmodelHint } from '../domain/submodelHint';
import { usePublicConfig } from './usePublicConfig';
import { inContent, isDppMetadataHint } from '../domain/dppModel';

export interface SubmodelResult {
  id: string;
  /** was die Schale vor dem Laden über das Teilmodell verrät */
  hint: SubmodelHint;
  raw?: RawResponse<Submodel>;
  error?: Error;
  loading: boolean;
  /** angefordert: sofort geladen, Kopfquelle oder aufgeklappt */
  wanted: boolean;
}

/**
 * Lädt die Verwaltungsschale zu einer Item-ID und danach die Teilmodelle parallel.
 * Die Teilmodelle kommen einzeln an; Ansichten zeigen, was schon da ist.
 * Business im Bedarfsmodus (Backoffice „Ansichten“) lädt sofort nur Kopfquellen, den Rest über `request`.
 */
export interface UseAssetOptions {
  view: 'business' | 'expert' | 'dpp';
  /** DPP: semanticIds der Inhalte des Passes; bei der Quelle Teilmodell erst nach dessen Laden bekannt */
  dppContent?: Ref<string[]>;
}

export function useAsset(itemId: Ref<string>, opts: UseAssetOptions = { view: 'expert' }) {
  const { config, configured, query: configQuery } = usePublicConfig();
  const api = computed(() => (configured.value ? createAasApi(config.value.server) : null));

  const shellQuery = useQuery({
    queryKey: computed(() => ['shell', api.value?.baseUrl, config.value.server.idDomain, itemId.value]),
    queryFn: ({ signal }) => api.value!.shell(itemId.value, signal),
    enabled: computed(() => !!api.value && !!itemId.value),
  });

  const hints = computed(() =>
    (shellQuery.data.value?.data.submodels ?? []).map((ref) => hintFor(ref, config.value.tiles)).filter((h): h is SubmodelHint => !!h),
  );
  const submodelIds = computed(() => hints.value.map((h) => h.id));

  const onDemand = computed(() => opts.view === 'business' && config.value.views.loading === 'onDemand');
  /** im Bedarfsmodus aufgeklappte Teilmodelle */
  const requested = ref(new Set<string>());
  watch(itemId, () => (requested.value = new Set()));
  /** Anlass fürs Aufrufprotokoll; null: (noch) nicht laden */
  const reasonFor = (h: SubmodelHint): string | null => {
    if (opts.view === 'expert') return 'Experten-Ansicht';
    if (opts.view === 'dpp') {
      const { source, metadataSemanticId } = config.value.dpp;
      if (source !== 'backoffice' && isDppMetadataHint(h, metadataSemanticId)) return 'DPP-Metadaten';
      return inContent(h.semanticId, opts.dppContent?.value ?? []) ? 'DPP-Inhalt' : null;
    }
    if (!onDemand.value) return 'Sofort laden';
    const uses = headerUses(h, config.value.header);
    if (uses.length) return `Kopf: ${uses.join(', ')}`;
    return requested.value.has(h.id) ? 'Kachel aufgeklappt' : null;
  };

  const submodelQueries = useQueries({
    queries: computed(() =>
      hints.value.map((h) => {
        const reason = reasonFor(h) ?? undefined;
        return {
          queryKey: ['submodel', api.value?.baseUrl, h.id],
          queryFn: ({ signal }: { signal: AbortSignal }) => api.value!.submodel(h.id, signal, reason),
          enabled: !!api.value && !!reason,
        };
      }),
    ),
  });

  const results = computed<SubmodelResult[]>(() =>
    hints.value.map((hint, i) => {
      const q = submodelQueries.value[i];
      const wanted = reasonFor(hint) !== null || !!q?.data;
      return { id: hint.id, hint, raw: q?.data, error: (q?.error as Error | null) ?? undefined, loading: wanted && !!q?.isPending && !q?.error, wanted };
    }),
  );

  /** Teilmodell nachladen, z. B. beim Aufklappen seiner Kachel */
  function request(id: string) {
    if (requested.value.has(id)) return;
    requested.value = new Set([...requested.value, id]);
  }

  /** Geladene Teilmodelle in der Reihenfolge der Schale */
  const submodels = computed(() => results.value.flatMap((r) => (r.raw ? [r.raw.data] : [])));
  /** fehlgeschlagenes Teilmodell erneut laden */
  function retry(id: string) {
    void submodelQueries.value[submodelIds.value.indexOf(id)]?.refetch();
  }

  // Im Bedarfsmodus zählen nur angeforderte Teilmodelle
  const progress = computed(() => {
    const wanted = results.value.filter((r) => r.wanted);
    return { total: wanted.length, done: wanted.filter((r) => !r.loading).length, failed: wanted.filter((r) => r.error).length };
  });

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

  // Vorschaubild immer abfragen, sobald die Schale da ist: defaultThumbnail sagt nichts darüber,
  // ob der Server wirklich ein Bild liefert (rc antwortet trotz Angabe mit 204).
  const thumbnailQuery = useQuery({
    queryKey: computed(() => ['thumbnail', api.value?.baseUrl, config.value.server.idDomain, itemId.value]),
    queryFn: ({ signal }) => api.value!.thumbnail(itemId.value, signal),
    enabled: computed(() => !!api.value && !!shellQuery.data.value),
  });

  const thumbnailUrl = ref<string>();
  const releaseThumbnail = () => {
    if (thumbnailUrl.value) URL.revokeObjectURL(thumbnailUrl.value);
    thumbnailUrl.value = undefined;
  };
  watch(
    () => thumbnailQuery.data.value,
    (blob) => {
      releaseThumbnail();
      if (blob) thumbnailUrl.value = URL.createObjectURL(blob);
    },
    { immediate: true },
  );
  onScopeDispose(releaseThumbnail);

  const thumbnailState = computed<'loading' | 'image' | 'none'>(() => {
    if (thumbnailUrl.value) return 'image';
    return thumbnailQuery.isPending.value && !thumbnailQuery.isError.value ? 'loading' : 'none';
  });

  return {
    config,
    api,
    state,
    shellQuery,
    shell: computed(() => shellQuery.data.value?.data),
    results,
    submodels,
    onDemand,
    request,
    retry,
    progress,
    descriptionQuery,
    online: computed(() => (descriptionQuery.isSuccess.value ? true : descriptionQuery.isError.value ? false : null)),
    thumbnailUrl,
    thumbnailState,
  };
}

export type AssetState = ReturnType<typeof useAsset>;
