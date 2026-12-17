<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { textIn, type TileKind } from '@axon-viewer/shared';
import ViewerHeader from '../components/viewer/ViewerHeader.vue';
import ViewerFooter from '../components/viewer/ViewerFooter.vue';
import StatePanel from '../components/viewer/StatePanel.vue';
import ProductHero from '../components/standard/ProductHero.vue';
import NameplateTile from '../components/standard/NameplateTile.vue';
import CarbonTile from '../components/standard/CarbonTile.vue';
import TechnicalTile from '../components/standard/TechnicalTile.vue';
import DocumentsTile from '../components/standard/DocumentsTile.vue';
import SubmodelTile from '../components/standard/SubmodelTile.vue';
import keyvisual from '../assets/ds/keyvisual.svg';
import { uploadUrl } from '../api/viewerApi';
import { useAsset } from '../composables/useAsset';
import { useAssetActions } from '../composables/useAssetActions';
import { useIsMobile } from '../composables/useIsMobile';
import { buildStandardModel } from '../domain/standardModel';
import { buildTileList, humanize, type TileEntry } from '../domain/tileList';

const route = useRoute();
const { t, locale } = useI18n();
const mobile = useIsMobile();
const itemId = computed(() => String(route.params.itemId ?? ''));
const asset = useAsset(itemId, { view: 'business' });
const { config, state, shell, submodels, results, progress, api, thumbnailUrl, thumbnailState, onDemand } = asset;
const { downloading, downloadAasx, copyAssetId } = useAssetActions(api, itemId);

const model = computed(() =>
  shell.value
    ? buildStandardModel(shell.value, submodels.value, {
        baseUrl: api.value?.baseUrl ?? '',
        locale: locale.value,
        itemId: itemId.value,
        thumbnailUrl: thumbnailUrl.value,
        header: config.value.header,
        tiles: config.value.tiles,
      })
    : null,
);

watch(
  () => model.value?.hero.designation,
  (d) => {
    document.title = d ? `${d} · ${itemId.value}` : 'Axon Viewer';
  },
  { immediate: true },
);

/* Kacheln: eine je Teilmodell der Schale, auch vor dem Laden */
const tiles = computed(() =>
  buildTileList(
    results.value.map((r) => ({ id: r.id, hint: r.hint, loaded: !!r.raw, loading: r.loading, error: r.error })),
    model.value,
  ),
);

/* Auf- und Zuklappen: sofort laden → alles offen; Bedarfsmodus → Spezialkacheln offen, Rest zu */
const openState = ref<Record<string, boolean>>({});
watch(itemId, () => (openState.value = {}));
const isOpen = (e: TileEntry) => openState.value[e.id] ?? (!onDemand.value || !!e.kind);
function setOpen(e: TileEntry, open: boolean) {
  openState.value = { ...openState.value, [e.id]: open };
  if (open) asset.request(e.id);
}

const KIND_TITLE: Record<TileKind, string> = { nameplate: 'standard.nameplate.title', technical: 'standard.technical.title', handover: 'standard.documents.title', carbon: 'standard.carbon.title' };
const pendingTitle = (e: TileEntry) => e.other?.title ?? (e.kind ? t(KIND_TITLE[e.kind]) : humanize(e.name));

const serialLabel = computed(() => textIn(config.value.header.serialLabel, locale.value) || t('standard.serial'));
const copyText = computed(() => model.value?.hero.assetId ?? model.value?.hero.productLink ?? '');
const banner = computed(() => {
  const b = config.value.branding;
  if (!b.showBanner) return null;
  return b.banner ? { src: uploadUrl(b.banner), own: true } : { src: keyvisual, own: false };
});
const errorDetail = computed(() => (asset.shellQuery.error.value as Error | null)?.message ?? '');
</script>

<template>
  <div class="page">
    <ViewerHeader active="business" :item-id="itemId" />

    <StatePanel v-if="state === 'config' || state === 'loading'" kind="loading" />
    <StatePanel v-else-if="state === 'not-configured'" kind="not-configured" />
    <StatePanel v-else-if="state === 'not-found'" kind="not-found" :item-id="itemId" />
    <StatePanel v-else-if="state === 'error'" kind="error" :detail="errorDetail" @retry="asset.shellQuery.refetch()" />

    <template v-else-if="model">
      <ProductHero
        :hero="model.hero"
        :kpis="model.kpis"
        :mobile="mobile"
        :serial-label="serialLabel"
        :downloading="downloading"
        :thumbnail-state="thumbnailState"
        :banner="banner"
        @download="downloadAasx"
        @copy="copyAssetId(copyText)"
      />

      <main class="main">
        <div v-if="!mobile" class="main__head">
          <span class="eyebrow">{{ t('standard.glance') }}</span>
          <h2 class="main__title">{{ t('standard.glanceTitle') }}</h2>
        </div>

        <div v-if="progress.done < progress.total" class="progress">
          <span>{{ t('state.loadingSubmodels', { done: progress.done, total: progress.total }) }}</span>
          <v-progress-linear :model-value="(progress.done / Math.max(progress.total, 1)) * 100" color="primary" height="3" />
        </div>
        <p v-if="progress.failed" class="failed">{{ t('state.submodelFailed', { count: progress.failed }, progress.failed) }}</p>

        <!-- Kacheln untereinander, volle Breite -->
        <div class="stack" :data-loading="onDemand ? 'onDemand' : 'eager'">
          <template v-for="(e, i) in tiles" :key="e.id">
            <NameplateTile v-if="e.special === 'nameplate'" :nameplate="model.nameplate!" :index="i" :open="isOpen(e)" @update:open="setOpen(e, $event)" />
            <TechnicalTile v-else-if="e.special === 'technical'" :technical="model.technical!" :index="i" :open="isOpen(e)" @update:open="setOpen(e, $event)" />
            <DocumentsTile v-else-if="e.special === 'handover'" :documents="model.documents!" :index="i" :open="isOpen(e)" @update:open="setOpen(e, $event)" />
            <CarbonTile v-else-if="e.special === 'carbon'" :carbon="model.carbon!" :index="i" :open="isOpen(e)" @update:open="setOpen(e, $event)" />
            <SubmodelTile
              v-else
              :title="pendingTitle(e)"
              :nodes="e.other?.tree"
              :state="e.state"
              :error="e.error"
              :special="!!e.kind"
              :summary="e.state === 'idle' ? t('standard.tile.notLoaded') : undefined"
              :index="i"
              :open="isOpen(e)"
              :data-submodel="e.name"
              @update:open="setOpen(e, $event)"
              @retry="asset.retry(e.id)"
            />
          </template>
        </div>
      </main>
    </template>

    <ViewerFooter />
  </div>
</template>

<style scoped>
.page {
  min-height: 100vh;
  background: var(--av-bg);
  display: flex;
  flex-direction: column;
}
.page > main,
.page > .main {
  flex: 1 0 auto;
}

/* Inhalt */
.main {
  width: 100%;
  max-width: 1440px;
  margin: 0 auto;
  padding: 48px 32px 96px;
}
.main__head {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 32px;
}
.main__title {
  font-size: 40px;
  line-height: 1.15;
  letter-spacing: -0.02em;
  font-weight: var(--av-heading-weight);
}
.progress {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 14px;
  color: var(--av-muted);
  margin-bottom: 24px;
  max-width: 420px;
}
.failed {
  margin: 0 0 24px;
  font-size: 14px;
  color: #c93c3c;
}
.stack {
  display: flex;
  flex-direction: column;
  gap: 24px;
}
@media (max-width: 759px) {
  .main {
    padding: 24px 20px 32px;
  }
  .stack {
    gap: 12px;
  }
}
</style>
