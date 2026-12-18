<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { mdiFormatListBulleted, mdiViewGridOutline } from '@mdi/js';
import { textIn } from '@axon-viewer/shared';
import ViewerHeader from '../components/viewer/ViewerHeader.vue';
import ViewerFooter from '../components/viewer/ViewerFooter.vue';
import StatePanel from '../components/viewer/StatePanel.vue';
import ProductHero from '../components/standard/ProductHero.vue';
import SubmodelStack from '../components/standard/SubmodelStack.vue';
import ExpandAll from '../components/standard/ExpandAll.vue';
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
import { buildTileList } from '../domain/tileList';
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
const stack = ref<InstanceType<typeof SubmodelStack> | null>(null);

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
          <div class="main__tools">
          <ExpandAll v-if="layout === 'list' && tiles.length > 1 && stack" :all-open="stack.allOpen" @toggle="stack.setAll($event)" />
          <div v-if="!mobile && offered.length > 1" class="layout-switch" role="group" :aria-label="t('standard.layout.label')">
            <button v-for="k in offered" :key="k" type="button" :aria-pressed="layout === k" :data-test="`layout-${k}`" :title="t(`standard.layout.${k}`)" @click="setLayout(k)">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="k === 'tiles' ? mdiViewGridOutline : mdiFormatListBulleted" /></svg>
              <span>{{ t(`standard.layout.${k}`) }}</span>
            </button>
          </div>
          </div>
        </div>

        <div class="status" aria-live="polite">
          <span v-if="loadingParts" class="status__pill" data-test="progress">
            <span class="status__spin" />{{ t('state.loadingSubmodels', { done: progress.done, total: progress.total }) }}
          </span>
          <span v-if="progress.failed" class="status__failed">{{ t('state.submodelFailed', { count: progress.failed }, progress.failed) }}</span>
        </div>

        <SubmodelStack ref="stack" :tiles="tiles" :model="model" :config="config" :layout="layout" :on-demand="onDemand" :item-id="itemId" @request="asset.request" @retry="asset.retry" />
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
.main__tools {
  display: flex;
  align-items: center;
  gap: 8px;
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
}
@media (prefers-reduced-motion: reduce) {
  .status__spin {
    animation: none;
  }
}
</style>
