<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { mdiFormatListBulleted, mdiViewGridOutline } from '@mdi/js';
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
import { useLayout } from '../composables/useLayout';
import { useAasImage } from '../composables/useAasImage';
import { devState } from '../stores/devState';
import { buildStandardModel } from '../domain/standardModel';
import { headerPending, headerUses } from '../domain/submodelHint';
import { buildTileList, humanize, type TileEntry } from '../domain/tileList';
import { iconFor } from '../domain/iconLibrary';
import { sectionHeadText } from '../domain/sectionHead';

const route = useRoute();
const { t, locale } = useI18n();
const mobile = useIsMobile();
const itemId = computed(() => String(route.params.itemId ?? ''));
const asset = useAsset(itemId, { view: 'business' });
const { config, state, shell, submodels, results, progress, api, thumbnailUrl, thumbnailState, onDemand } = asset;
const { downloading, downloadAasx, copyAssetId } = useAssetActions(api, itemId);
const { layout: chosenLayout, offered, setLayout } = useLayout(config);
/* Mobil gibt es nur die Liste; die Wahl am Desktop bleibt gemerkt */
const layout = computed(() => (mobile.value ? 'list' : chosenLayout.value));

/* Solange eine Kopfquelle lädt, zeigt der Kopf Platzhalter statt idShort oder Item-ID */
const pending = computed(() => headerPending(results.value, config.value.header));
const built = computed(() =>
  shell.value
    ? buildStandardModel(shell.value, submodels.value, {
        baseUrl: api.value?.baseUrl ?? '',
        locale: locale.value,
        itemId: itemId.value,
        thumbnailUrl: thumbnailUrl.value,
        header: config.value.header,
        tiles: config.value.tiles,
        headerPending: pending.value,
      })
    : null,
);

/* Firmenlogo über den AAS-Client, damit es im Aufrufprotokoll steht; bis es da ist, kein Logo */
const logo = useAasImage(api, computed(() => built.value?.nameplate?.logo), 'Firmenlogo');
const model = computed(() => {
  const m = built.value;
  if (!m?.nameplate?.logo) return m;
  return { ...m, nameplate: { ...m.nameplate, logo: logo.value } };
});

/* Entwicklermodus: was diese Seite lädt und warum */
watch(
  () => [results.value, itemId.value, layout.value, config.value] as const,
  () => {
    const c = config.value;
    devState.value = {
      itemId: itemId.value,
      baseUrl: api.value?.baseUrl ?? c.server.baseUrl,
      idDomain: c.server.idDomain,
      shellId: api.value?.shellId(itemId.value) ?? '',
      loading: onDemand.value ? 'onDemand' : 'eager',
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

/*
 * Auf- und Zuklappen. Liste: sofort laden → alles offen; Bedarfsmodus → offen, was ohnehin lädt (Kopfquellen), Rest zu.
 * Kacheln: alles geschlossen, bis der Besucher eine Kachel öffnet.
 */
const openState = ref<Record<string, boolean>>({});
watch([itemId, layout], () => (openState.value = {}));
const isOpen = (e: TileEntry) => openState.value[e.id] ?? (layout.value === 'list' && (!onDemand.value || e.state !== 'idle'));
function setOpen(e: TileEntry, open: boolean) {
  openState.value = { ...openState.value, [e.id]: open };
  if (open) asset.request(e.id);
}

const KIND_TITLE: Record<TileKind, string> = { nameplate: 'standard.nameplate.title', technical: 'standard.technical.title', handover: 'standard.documents.title', carbon: 'standard.carbon.title' };
const pendingTitle = (e: TileEntry) => e.other?.title ?? (e.kind ? t(KIND_TITLE[e.kind]) : humanize(e.name));
const iconOf = (e: TileEntry) => iconFor(e.semanticId, config.value.icons);

const sectionHead = computed(() => sectionHeadText(config.value.sectionHead, locale.value, t));
const serialLabel = computed(() => textIn(config.value.header.serialLabel, locale.value) || t('standard.serial'));
const copyText = computed(() => model.value?.hero.assetId ?? '');
const banner = computed(() => {
  const b = config.value.branding;
  if (!b.showBanner) return null;
  return b.banner ? { src: uploadUrl(b.banner), own: true } : { src: keyvisual, own: false };
});
const errorDetail = computed(() => (asset.shellQuery.error.value as Error | null)?.message ?? '');
const loadingParts = computed(() => progress.value.done < progress.value.total);
</script>

<template>
  <div class="page">
    <ViewerHeader active="business" :item-id="itemId" />
    <div class="page-progress" :class="{ 'is-active': state === 'loading' || loadingParts }" aria-hidden="true">
      <span :style="{ width: state === 'loading' ? '20%' : `${(progress.done / Math.max(progress.total, 1)) * 100}%` }" />
    </div>

    <StatePanel v-if="state === 'config' || state === 'loading'" kind="loading" />
    <StatePanel v-else-if="state === 'not-configured'" kind="not-configured" />
    <StatePanel v-else-if="state === 'not-found'" kind="not-found" :item-id="itemId" />
    <StatePanel v-else-if="state === 'error'" kind="error" :detail="errorDetail" @retry="asset.shellQuery.refetch()" />

    <template v-else-if="model">
      <ProductHero
        :hero="model.hero"
        :kpis="model.kpis"
        :mobile="mobile"
        :variant="config.header.variant"
        :serial-label="serialLabel"
        :downloading="downloading"
        :thumbnail-state="thumbnailState"
        :banner="banner"
        @download="downloadAasx"
        @copy="copyAssetId(copyText)"
      />

      <main class="main">
        <div class="main__head">
          <div class="main__titles">
            <span class="eyebrow">{{ sectionHead.eyebrow }}</span>
            <h2 class="main__title">{{ sectionHead.title }}</h2>
          </div>
          <div v-if="!mobile && offered.length > 1" class="layout-switch" role="group" :aria-label="t('standard.layout.label')">
            <button v-for="k in offered" :key="k" type="button" :aria-pressed="layout === k" :data-test="`layout-${k}`" :title="t(`standard.layout.${k}`)" @click="setLayout(k)">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="k === 'tiles' ? mdiViewGridOutline : mdiFormatListBulleted" /></svg>
              <span>{{ t(`standard.layout.${k}`) }}</span>
            </button>
          </div>
        </div>

        <div class="status" aria-live="polite">
          <span v-if="loadingParts" class="status__pill" data-test="progress">
            <span class="status__spin" />{{ t('state.loadingSubmodels', { done: progress.done, total: progress.total }) }}
          </span>
          <span v-if="progress.failed" class="status__failed">{{ t('state.submodelFailed', { count: progress.failed }, progress.failed) }}</span>
        </div>

        <div class="stack" :class="`is-${layout}`" :data-layout="layout" :data-loading="onDemand ? 'onDemand' : 'eager'">
          <template v-for="(e, i) in tiles" :key="e.id">
            <NameplateTile
              v-if="e.special === 'nameplate'"
              :nameplate="model.nameplate!"
              :variant="config.tileVariants.nameplate"
              :icon="iconOf(e)"
              :layout="layout"
              :index="i"
              :open="isOpen(e)"
              @update:open="setOpen(e, $event)"
            />
            <TechnicalTile
              v-else-if="e.special === 'technical'"
              :technical="model.technical!"
              :variant="config.tileVariants.technical"
              :icon="iconOf(e)"
              :layout="layout"
              :index="i"
              :open="isOpen(e)"
              @update:open="setOpen(e, $event)"
            />
            <DocumentsTile
              v-else-if="e.special === 'handover'"
              :documents="model.documents!"
              :variant="config.tileVariants.handover"
              :icon="iconOf(e)"
              :layout="layout"
              :index="i"
              :open="isOpen(e)"
              @update:open="setOpen(e, $event)"
            />
            <CarbonTile
              v-else-if="e.special === 'carbon'"
              :carbon="model.carbon!"
              :variant="config.tileVariants.carbon"
              :icon="iconOf(e)"
              :layout="layout"
              :index="i"
              :open="isOpen(e)"
              @update:open="setOpen(e, $event)"
            />
            <SubmodelTile
              v-else
              :title="pendingTitle(e)"
              :nodes="e.other?.tree"
              :state="e.state"
              :error="e.error"
              :special="!!e.kind"
              :icon="iconOf(e)"
              :layout="layout"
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

/* dünner Fortschritt unter der Kopfleiste, nur solange etwas lädt */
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
  padding: 48px 32px 96px;
  box-sizing: border-box;
}
.main__head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 16px;
}
.main__titles {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.main__title {
  font-size: 36px;
  line-height: 1.15;
  letter-spacing: -0.01em;
  font-weight: var(--av-heading-weight);
}
.layout-switch {
  display: flex;
  gap: 2px;
  padding: 4px;
  background: #ffffff;
  border-radius: 999px;
}
.layout-switch button {
  all: unset;
  cursor: pointer;
  height: 40px;
  padding: 0 16px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  border-radius: 999px;
  font-size: 14px;
  font-weight: 600;
  color: var(--av-muted);
}
.layout-switch button[aria-pressed='true'] {
  background: var(--av-text);
  color: #ffffff;
}
.layout-switch button:focus-visible {
  outline: 2px solid var(--av-hero);
  outline-offset: 2px;
}
.layout-switch svg {
  width: 20px;
  height: 20px;
  fill: currentColor;
}
.status {
  min-height: 32px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px 16px;
  margin-bottom: 16px;
}
.status__pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--av-muted);
  background: #ffffff;
  padding: 6px 14px;
  border-radius: 999px;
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
.stack.is-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.stack.is-tiles {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 1fr));
  gap: 20px;
}
@media (max-width: 759px) {
  .main {
    padding: 28px 20px 32px;
  }
  .main__title {
    font-size: 22px;
  }
  .main__titles .eyebrow {
    display: none;
  }
  .layout-switch button {
    padding: 0 12px;
  }
  .layout-switch button span {
    display: none;
  }
  .stack.is-list,
  .stack.is-tiles {
    gap: 10px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .status__spin {
    animation: none;
  }
}
</style>
