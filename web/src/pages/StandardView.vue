<script setup lang="ts">
import { computed, ref, watch, type Component } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { mdiDownload } from '@mdi/js';
import { textIn } from '@axon-viewer/shared';
import ViewerHeader from '../components/viewer/ViewerHeader.vue';
import ViewerFooter from '../components/viewer/ViewerFooter.vue';
import StatePanel from '../components/viewer/StatePanel.vue';
import NameplateTile from '../components/standard/NameplateTile.vue';
import CarbonTile from '../components/standard/CarbonTile.vue';
import TechnicalTile from '../components/standard/TechnicalTile.vue';
import DocumentsTile from '../components/standard/DocumentsTile.vue';
import LifecycleTile from '../components/standard/LifecycleTile.vue';
import ContactTile from '../components/standard/ContactTile.vue';
import StructureTile from '../components/standard/StructureTile.vue';
import SubmodelTile from '../components/standard/SubmodelTile.vue';
import IdLinkQr from '../components/standard/IdLinkQr.vue';
import ProductPlaceholder from '../components/standard/ProductPlaceholder.vue';
import keyvisual from '../assets/ds/keyvisual.svg';
import { uploadUrl } from '../api/viewerApi';
import { useAsset } from '../composables/useAsset';
import { useAssetActions } from '../composables/useAssetActions';
import { useIsMobile } from '../composables/useIsMobile';
import { buildStandardModel } from '../domain/standardModel';
import type { ResolvedKpi } from '../domain/headerModel';

const route = useRoute();
const { t, locale } = useI18n();
const mobile = useIsMobile();
const itemId = computed(() => String(route.params.itemId ?? ''));
const asset = useAsset(itemId);
const { config, state, shell, submodels, progress, api, thumbnailUrl, thumbnailState } = asset;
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

const imageFailed = ref(false);
watch(thumbnailUrl, () => (imageFailed.value = false));

interface TileDef {
  key: string;
  is: Component;
  props: Record<string, unknown>;
  wide?: boolean;
}

const tiles = computed<{ desktop: TileDef[]; mobile: TileDef[] }>(() => {
  const m = model.value;
  if (!m) return { desktop: [], mobile: [] };
  const by: Record<string, TileDef | undefined> = {
    nameplate: m.nameplate && { key: 'nameplate', is: NameplateTile, props: { nameplate: m.nameplate }, wide: true },
    carbon: m.carbon && { key: 'carbon', is: CarbonTile, props: { carbon: m.carbon } },
    technical: m.technical && { key: 'technical', is: TechnicalTile, props: { technical: m.technical } },
    documents: m.documents && { key: 'documents', is: DocumentsTile, props: { documents: m.documents } },
    lifecycle: m.lifecycle && { key: 'lifecycle', is: LifecycleTile, props: { events: m.lifecycle.events, tree: m.lifecycle.tree } },
    contact: m.contact && { key: 'contact', is: ContactTile, props: { contact: m.contact, serial: m.hero.serial }, wide: true },
    structure: m.structure && { key: 'structure', is: StructureTile, props: { root: m.structure.root, children: m.structure.children, tree: m.structure.tree } },
  };
  const others: TileDef[] = m.others.map((o) => ({ key: `other-${o.submodelId}`, is: SubmodelTile, props: { title: o.title, nodes: o.tree } }));
  const pick = (keys: string[]) => keys.map((k) => by[k]).filter((x): x is TileDef => !!x);
  return {
    desktop: [...pick(['nameplate', 'carbon', 'technical', 'documents', 'lifecycle', 'contact', 'structure']), ...others],
    mobile: [...pick(['carbon', 'nameplate', 'technical', 'documents', 'lifecycle', 'structure']), ...others, ...pick(['contact'])],
  };
});

const heroLine = computed(() => [model.value?.hero.manufacturer, model.value?.hero.family].filter(Boolean).join(' · '));
const serialLabel = computed(() => textIn(config.value.header.serialLabel, locale.value) || t('standard.serial'));
const kpiLabel = (k: ResolvedKpi) => k.label ?? t(`standard.kpi.${k.builtin}`);
const copyText = computed(() => model.value?.hero.assetId ?? model.value?.hero.productLink ?? '');
const pictureLabel = computed(() => t(thumbnailState.value === 'loading' ? 'standard.pictureLoading' : 'standard.picture'));
const banner = computed(() => {
  const b = config.value.branding;
  if (!b.showBanner) return null;
  return b.banner ? { src: uploadUrl(b.banner), own: true } : { src: keyvisual, own: false };
});
const errorDetail = computed(() => (asset.shellQuery.error.value as Error | null)?.message ?? '');
</script>

<template>
  <div class="page">
    <ViewerHeader active="standard" :item-id="itemId" />

    <StatePanel v-if="state === 'config' || state === 'loading'" kind="loading" />
    <StatePanel v-else-if="state === 'not-configured'" kind="not-configured" />
    <StatePanel v-else-if="state === 'not-found'" kind="not-found" :item-id="itemId" />
    <StatePanel v-else-if="state === 'error'" kind="error" :detail="errorDetail" @retry="asset.shellQuery.refetch()" />

    <template v-else-if="model">
      <section class="hero" :class="{ 'is-mobile': mobile }">
        <div class="hero__inner">
          <div class="hero__text">
            <div class="hero__titles">
              <span v-if="heroLine" class="hero__line">{{ heroLine }}</span>
              <h1 class="hero__title">{{ model.hero.designation }}</h1>
            </div>
            <div class="hero__serial-row">
              <div v-if="model.hero.serial" class="hero__serial">
                <span class="eyebrow">{{ serialLabel }}</span>
                <span class="mono hero__serial-value">{{ model.hero.serial }}</span>
              </div>
              <button
                v-if="mobile"
                type="button"
                class="dl"
                data-test="download"
                :disabled="downloading"
                :aria-label="downloading ? t('standard.downloading') : t('standard.download')"
                :title="downloading ? t('standard.downloading') : t('standard.download')"
                @click="downloadAasx"
              >
                <v-progress-circular v-if="downloading" indeterminate size="22" width="2" />
                <svg v-else viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiDownload" /></svg>
              </button>
            </div>
            <div v-if="!mobile" class="hero__facts">
              <div v-if="model.kpis.length" class="hero__kpis" :style="{ '--kpi-count': model.kpis.length }">
                <div v-for="k in model.kpis" :key="k.key" class="kpi">
                  <span class="kpi__value">{{ k.value }}</span>
                  <span class="kpi__label">{{ kpiLabel(k) }}</span>
                </div>
              </div>
              <button
                type="button"
                class="dl"
                data-test="download"
                :disabled="downloading"
                :aria-label="downloading ? t('standard.downloading') : t('standard.download')"
                :title="downloading ? t('standard.downloading') : t('standard.download')"
                @click="downloadAasx"
              >
                <v-progress-circular v-if="downloading" indeterminate size="24" width="2" />
                <svg v-else viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiDownload" /></svg>
              </button>
            </div>
          </div>
          <div class="hero__media">
            <div class="hero__picture">
              <img v-if="model.hero.thumbnailUrl && !imageFailed" :src="model.hero.thumbnailUrl" :alt="model.hero.designation" @error="imageFailed = true" />
              <ProductPlaceholder v-else :loading="thumbnailState === 'loading'" :label="pictureLabel" />
              <IdLinkQr
                v-if="model.hero.productLink"
                class="hero__qr"
                :value="model.hero.productLink"
                :kind="model.hero.assetKind"
                :label="t('standard.copyAssetId')"
                @copy="copyAssetId(copyText)"
              />
            </div>
          </div>
        </div>
      </section>

      <div v-if="banner" aria-hidden="true" class="kv" :class="{ 'is-own': banner.own }" data-test="banner"><img :src="banner.src" alt="" /></div>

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

        <div v-if="mobile && model.kpis.length" class="mkpis">
          <component
            :is="k.builtin === 'documents' ? 'a' : 'div'"
            v-for="k in model.kpis"
            :key="k.key"
            class="mkpi"
            :href="k.builtin === 'documents' ? '#dokumente' : undefined"
          >
            <span class="mkpi__value">{{ k.value }}</span>
            <span class="mkpi__label">{{ kpiLabel(k) }}{{ k.builtin === 'documents' ? ' →' : '' }}</span>
          </component>
        </div>

        <div class="grid">
          <component :is="tile.is" v-for="tile in mobile ? tiles.mobile : tiles.desktop" :key="tile.key" v-bind="tile.props" :class="{ 'is-wide': tile.wide }" />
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

/* Hero */
.hero {
  background: #ffffff;
}
.hero__inner {
  max-width: 1440px;
  margin: 0 auto;
  padding: 72px 32px 48px;
  display: flex;
  flex-wrap: wrap;
  gap: 56px;
  align-items: center;
}
.hero__text {
  /* 480 + Bild 380 + Abstand + Rand passen ab 1024 px nebeneinander */
  flex: 999 1 480px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 28px;
}
.hero__titles {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.hero__line {
  font-size: calc(var(--av-base-size) + 2px);
  font-weight: 500;
  color: var(--av-muted);
}
.hero__title {
  font-size: var(--av-title-size);
  line-height: 1.04;
  letter-spacing: -0.03em;
  font-weight: var(--av-heading-strong);
  overflow-wrap: anywhere;
}
.hero__serial-row {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
}
.hero__serial {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
.hero__serial-value {
  font-size: 30px;
  font-weight: 500;
  letter-spacing: 0.02em;
  overflow-wrap: anywhere;
}
.hero__facts {
  display: flex;
  align-items: flex-end;
  gap: 24px;
  max-width: 860px;
}
.hero__kpis {
  flex: 1 1 auto;
  display: grid;
  grid-template-columns: repeat(var(--kpi-count), minmax(0, 1fr));
  gap: 24px;
  max-width: calc(var(--kpi-count) * 190px);
}
.kpi {
  display: flex;
  flex-direction: column;
  gap: 6px;
  border-top: 2px solid var(--av-primary);
  padding-top: 14px;
  min-width: 0;
}
.kpi__value {
  font-family: var(--av-font-heading);
  font-size: 34px;
  font-weight: var(--av-heading-strong);
  letter-spacing: -0.02em;
  line-height: 1;
  overflow-wrap: anywhere;
}
.kpi__label {
  font-size: calc(var(--av-base-size) - 2px);
  color: var(--av-muted);
}

/* Download als Symbol */
.dl {
  all: unset;
  box-sizing: border-box;
  cursor: pointer;
  flex: 0 0 auto;
  width: 56px;
  height: 56px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--av-primary);
  color: var(--av-on-primary);
  border-radius: var(--av-button-radius);
  transition: background 160ms var(--av-ease);
}
.dl:hover {
  background: var(--av-primary-hover);
}
.dl:disabled {
  cursor: progress;
}
.dl:focus-visible {
  outline: 2px solid var(--av-hero);
  outline-offset: 3px;
}
.dl svg {
  width: 26px;
  height: 26px;
  fill: currentColor;
}

.hero__media {
  flex: 1 1 380px;
  min-width: 0;
  max-width: 560px;
}
.hero__picture {
  position: relative;
  width: 100%;
  aspect-ratio: 1 / 1;
  background: #efefef;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--av-muted);
  font-size: 15px;
}
.hero__picture img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}
/* Platzhalter rückt nach oben, damit der QR-Code seine Beschriftung nicht verdeckt */
.hero__picture:has(.hero__qr) :deep(.ph) {
  padding-bottom: 136px;
}
.hero.is-mobile .hero__picture:has(.hero__qr) :deep(.ph) {
  padding-bottom: 108px;
}
/* QR-Code allein, unten links im Produktbild */
.hero__qr {
  position: absolute;
  left: 16px;
  bottom: 16px;
  width: 112px;
  padding: 10px;
  background: #ffffff;
  box-shadow: 0 6px 20px rgba(27, 29, 38, 0.12);
}

/* Mobil */
.hero.is-mobile .hero__inner {
  padding: 28px 20px 24px;
  flex-direction: column;
  /* Spalte mit Umbruch misst das Bild vor seiner Breite (220 statt 350 px), dann überdeckt der Banner den QR-Code */
  flex-wrap: nowrap;
  align-items: stretch;
  gap: 18px;
}
.hero.is-mobile .hero__text {
  flex: none;
  gap: 18px;
}
.hero.is-mobile .hero__titles {
  gap: 8px;
}
.hero.is-mobile .hero__line {
  font-size: 15px;
}
.hero.is-mobile .hero__title {
  font-size: calc(var(--av-title-size) * 0.61);
  line-height: 1.02;
  hyphens: auto;
}
.hero.is-mobile .hero__serial-value {
  font-size: 20px;
}
.hero.is-mobile .dl {
  width: 48px;
  height: 48px;
}
.hero.is-mobile .hero__media {
  flex: none;
  max-width: none;
}
.hero.is-mobile .hero__qr {
  width: 88px;
  padding: 8px;
  left: 12px;
  bottom: 12px;
}

.kv {
  background: #ffffff;
  height: 240px;
  overflow: hidden;
  position: relative;
}
.kv img {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 1500px;
  max-width: none;
  transform: translate(-50%, -50%);
}
.kv.is-own img {
  width: 100%;
  height: 100%;
  object-fit: cover;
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
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 380px), 1fr));
  gap: 24px;
  align-items: start;
}
@media (min-width: 1100px) {
  .grid > .is-wide {
    grid-column: span 2;
  }
}

.mkpis {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 12px;
}
.mkpi {
  background: #ffffff;
  box-shadow: var(--av-shadow);
  border-radius: var(--av-card-radius);
  padding: 18px 16px;
  text-decoration: none;
  color: var(--av-text);
  display: flex;
  flex-direction: column;
  gap: 6px;
  border-top: 2px solid var(--av-primary);
  min-width: 0;
}
.mkpi:hover {
  color: var(--av-text);
}
.mkpi__value {
  font-family: var(--av-font-heading);
  font-size: 30px;
  font-weight: var(--av-heading-strong);
  letter-spacing: -0.02em;
  line-height: 1;
  overflow-wrap: anywhere;
}
.mkpi__label {
  font-size: calc(var(--av-base-size) - 2px);
  color: var(--av-muted);
}

@media (max-width: 759px) {
  .kv {
    height: 96px;
  }
  .kv img {
    width: 620px;
  }
  .main {
    padding: 24px 20px 32px;
  }
  .grid {
    gap: 12px;
  }
}
</style>
