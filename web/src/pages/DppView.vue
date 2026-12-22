<script setup lang="ts">
/**
 * /<ItemID>/dpp: digitaler Produktpass nach IDTA 02099-1. Oben die Angaben des Passes,
 * darunter seine Inhalte als Bereiche wie in Business, als Kacheln oder Liste.
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { resolveIdDomain } from '@axon-viewer/shared';
import ViewerHeader from '../components/viewer/ViewerHeader.vue';
import ViewerFooter from '../components/viewer/ViewerFooter.vue';
import StatePanel from '../components/viewer/StatePanel.vue';
import DppPassport from '../components/dpp/DppPassport.vue';
import SubmodelStack from '../components/standard/SubmodelStack.vue';
import ExpandAll from '../components/standard/ExpandAll.vue';
import LayoutSwitch from '../components/standard/LayoutSwitch.vue';
import { useAsset } from '../composables/useAsset';
import { useAssetActions } from '../composables/useAssetActions';
import { useIsMobile } from '../composables/useIsMobile';
import { useLayout } from '../composables/useLayout';
import { devState } from '../stores/devState';
import { buildStandardModel } from '../domain/standardModel';
import { headerPending, headerUses, waitingSlots } from '../domain/submodelHint';
import { buildTileList } from '../domain/tileList';
import { dppFromConfig, dppFromSubmodel, inContent, isDppMetadataHint, type DppMeta } from '../domain/dppModel';
import { isNotFound } from '../domain/aasErrors';

const route = useRoute();
const { t, locale } = useI18n();
const stack = ref<InstanceType<typeof SubmodelStack> | null>(null);
const itemId = computed(() => String(route.params.itemId ?? ''));

/* Inhalte des Passes; bei der Quelle Teilmodell erst bekannt, wenn es geladen ist */
const contentIds = shallowRef<string[]>([]);
const asset = useAsset(itemId, { view: 'dpp', dppContent: contentIds });
const { config, state, shell, submodels, results, progress, api } = asset;
const { copyAssetId } = useAssetActions(api, itemId);
const mobile = useIsMobile();
const { layout: chosenLayout, offered, setLayout } = useLayout(config);
/* Mobil gibt es nur die Liste, wie in Business */
const layout = computed(() => (mobile.value ? 'list' : chosenLayout.value));

const isMeta = (h: { semanticId: string; name: string }) => isDppMetadataHint(h, config.value.dpp.metadataSemanticId);
const metaResult = computed(() => (config.value.dpp.source === 'backoffice' ? undefined : results.value.find((r) => isMeta(r.hint))));

/**
 * Angaben des Passes; null: kein Pass (Quelle Teilmodell, Schale ohne DppMetadata), undefined: lädt noch.
 * Bei „auto“ gelten ohne Teilmodell, oder wenn es fehlt, die Angaben aus dem Backoffice.
 */
const meta = computed<DppMeta | null | undefined>(() => {
  if (!shell.value) return undefined;
  const source = config.value.dpp.source;
  const r = metaResult.value;
  const fallback = source === 'backoffice' || (source === 'auto' && (!r || (!!r.error && isNotFound(r.error))));
  if (fallback) {
    const origin = typeof location === 'undefined' ? '' : location.origin;
    return dppFromConfig(config.value.dpp, shell.value, itemId.value, resolveIdDomain(config.value.server.idDomain, origin));
  }
  if (!r) return null;
  if (r.raw) return dppFromSubmodel(r.raw.data);
  return r.error ? null : undefined;
});
watch(
  () => meta.value?.contentIds ?? [],
  (ids) => {
    if (ids.join('\n') !== contentIds.value.join('\n')) contentIds.value = ids;
  },
  { immediate: true },
);

const model = computed(() =>
  shell.value
    ? buildStandardModel(shell.value, submodels.value, {
        baseUrl: api.value?.baseUrl ?? '',
        locale: locale.value,
        itemId: itemId.value,
        header: config.value.header,
        tiles: config.value.tiles,
        headerPending: headerPending(results.value, config.value.header),
        waitingSlots: waitingSlots(results.value, config.value.header),
      })
    : null,
);
/* leer, solange die Quelle des Titels lädt; der Pass zeigt dann einen Platzhalter */
const title = computed(() => model.value?.hero.designation || (model.value?.hero.pending ? '' : itemId.value));

/* Bereiche: nur die Inhalte des Passes, in ihrer Reihenfolge; das DppMetadata selbst nicht */
const tiles = computed(() => {
  const ids = contentIds.value;
  const order = (semanticId: string) => ids.findIndex((c) => inContent(semanticId, [c]));
  const sources = results.value
    .filter((r) => !isMeta(r.hint) && inContent(r.hint.semanticId, ids))
    .map((r) => ({ id: r.id, hint: r.hint, loaded: !!r.raw, loading: r.loading, error: r.error }));
  const rank = new Map(sources.map((s, i) => [s.id, order(s.hint.semanticId) * 1000 + i]));
  return buildTileList(sources, model.value).sort((a, b) => rank.get(a.id)! - rank.get(b.id)!);
});

/* Entwicklermodus: was diese Seite lädt und warum */
watch(
  () => [results.value, itemId.value, config.value, layout.value] as const,
  () => {
    const c = config.value;
    devState.value = {
      itemId: itemId.value,
      baseUrl: api.value?.baseUrl ?? c.server.baseUrl,
      idDomain: c.server.idDomain,
      shellId: api.value?.shellId(itemId.value) ?? '',
      loading: 'eager',
      layout: layout.value,
      headerVariant: c.header.variant,
      submodels: results.value.map((r) => ({
        id: r.id,
        name: r.hint.name,
        semanticId: r.hint.semanticId,
        kind: r.hint.kind,
        headerUses: headerUses(r.hint, c.header),
        state: r.error ? 'error' : r.raw ? 'loaded' : r.loading ? 'loading' : 'idle',
        error: r.error?.message,
      })),
    };
  },
  { immediate: true },
);
onBeforeUnmount(() => (devState.value = null));

watch(
  title,
  (d) => {
    document.title = d ? `${t('dpp.eyebrow')} · ${d}` : 'Axon Viewer';
  },
  { immediate: true },
);

const errorDetail = computed(() => (asset.shellQuery.error.value as Error | null)?.message ?? '');
const loadingParts = computed(() => progress.value.done < progress.value.total);
</script>

<template>
  <div class="page">
    <ViewerHeader active="dpp" :item-id="itemId" />
    <div class="page-progress" :class="{ 'is-active': state === 'loading' || loadingParts }" aria-hidden="true">
      <span :style="{ width: state === 'loading' ? '20%' : `${(progress.done / Math.max(progress.total, 1)) * 100}%` }" />
    </div>

    <StatePanel v-if="state === 'config' || state === 'loading' || (state === 'ready' && meta === undefined)" kind="loading" />
    <StatePanel v-else-if="state === 'not-configured'" kind="not-configured" />
    <StatePanel v-else-if="state === 'not-found'" kind="not-found" :item-id="itemId" />
    <StatePanel v-else-if="state === 'error'" kind="error" :detail="errorDetail" @retry="asset.shellQuery.refetch()" />

    <main v-else-if="meta === null" class="main">
      <div class="empty" data-test="dpp-none">
        <span class="eyebrow">{{ t('dpp.eyebrow') }}</span>
        <h1 class="empty__title">{{ title || itemId }}</h1>
        <p class="empty__text">{{ t('dpp.noPassport') }}</p>
      </div>
    </main>

    <template v-else-if="meta && model">
      <DppPassport :meta="meta" :title="title" @copy="copyAssetId" />

      <main class="main">
        <div class="main__head">
          <h2 class="main__title">{{ t('dpp.contents') }}</h2>
          <div class="main__tools">
            <ExpandAll v-if="tiles.length > 1 && stack" :all-open="stack.allOpen" @toggle="stack.setAll($event)" />
            <LayoutSwitch v-if="!mobile && offered.length > 1 && tiles.length" :offered="offered" :layout="layout" @select="setLayout" />
          </div>
        </div>
        <div class="status" aria-live="polite">
          <span v-if="loadingParts" class="status__pill" data-test="progress">
            <span class="status__spin" />{{ t('state.loadingSubmodels', { done: progress.done, total: progress.total }) }}
          </span>
          <span v-if="progress.failed" class="status__failed">{{ t('state.submodelFailed', { count: progress.failed }, progress.failed) }}</span>
        </div>
        <SubmodelStack v-if="tiles.length" ref="stack" :tiles="tiles" :model="model" :config="config" :layout="layout" :on-demand="false" :item-id="itemId" data-test="dpp-contents" @request="asset.request" @retry="asset.retry" />
        <p v-else class="empty__text" data-test="dpp-no-content">{{ t('dpp.noContent') }}</p>
      </main>
    </template>

    <ViewerFooter />
  </div>
</template>

<style scoped>
.page {
  /* füllt die Höhe unter der Hinweisleiste; v-application__wrap ist eine Spalte mit 100dvh */
  flex: 1 0 auto;
  background: var(--av-bg);
  display: flex;
  flex-direction: column;
}
.page > .main {
  flex: 1 0 auto;
}
.page-progress {
  height: 3px;
  background: transparent;
  position: relative;
  overflow: hidden;
}
.page-progress.is-active {
  background: var(--av-line);
}
.page-progress span {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  background: var(--av-primary);
  transition:
    width 400ms var(--av-ease),
    opacity 400ms var(--av-ease) 300ms;
}
.page-progress:not(.is-active) span {
  opacity: 0;
}
.main {
  width: 100%;
  max-width: 1440px;
  margin: 0 auto;
  padding: 40px 32px 96px;
  box-sizing: border-box;
}
.main__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 8px;
}
.main__tools {
  display: flex;
  align-items: center;
  gap: 8px;
}
.main__title {
  margin: 0;
  font-size: 30px;
  line-height: 1.15;
  font-weight: var(--av-heading-weight);
}
.status {
  min-height: 32px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px 16px;
  margin-bottom: 12px;
}
.status__pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--av-muted);
  background: #ffffff;
  padding: 6px 14px;
  border-radius: var(--av-button-radius);
}
.status__spin {
  width: 12px;
  height: 12px;
  border: 2px solid var(--av-primary-tint);
  border-top-color: var(--av-primary);
  border-radius: 50%;
  animation: spin 0.9s linear infinite;
}
@keyframes spin {
  to {
    rotate: 360deg;
  }
}
.status__failed {
  font-size: 14px;
  color: #c93c3c;
}
.empty {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.empty__title {
  margin: 0;
  font-size: 36px;
  font-weight: var(--av-heading-weight);
  overflow-wrap: anywhere;
}
.empty__text {
  margin: 0;
  font-size: 16px;
  color: var(--av-muted);
}
@media (max-width: 759px) {
  .main {
    padding: 24px 20px 32px;
  }
  .main__title {
    font-size: 22px;
  }
  .empty__title {
    font-size: 26px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .status__spin {
    animation: none;
  }
}
</style>
