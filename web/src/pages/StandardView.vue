<script setup lang="ts">
import { computed, ref, watch, type Component } from 'vue';
import { useRoute, type RouteLocationRaw } from 'vue-router';
import { useI18n } from 'vue-i18n';
import ViewerHeader from '../components/viewer/ViewerHeader.vue';
import ViewerFooter from '../components/viewer/ViewerFooter.vue';
import StatePanel from '../components/viewer/StatePanel.vue';
import AvButton from '../components/ds/AvButton.vue';
import NameplateTile from '../components/standard/NameplateTile.vue';
import CarbonTile from '../components/standard/CarbonTile.vue';
import TechnicalTile from '../components/standard/TechnicalTile.vue';
import DocumentsTile from '../components/standard/DocumentsTile.vue';
import LifecycleTile from '../components/standard/LifecycleTile.vue';
import ContactTile from '../components/standard/ContactTile.vue';
import StructureTile from '../components/standard/StructureTile.vue';
import OtherTile from '../components/standard/OtherTile.vue';
import IdLinkQr from '../components/standard/IdLinkQr.vue';
import ProductPlaceholder from '../components/standard/ProductPlaceholder.vue';
import keyvisual from '../assets/ds/keyvisual.svg';
import { useAsset } from '../composables/useAsset';
import { useAssetActions } from '../composables/useAssetActions';
import { useIsMobile } from '../composables/useIsMobile';
import { buildStandardModel } from '../domain/standardModel';
import { ROUTES } from '../router';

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

const expertTo = (submodelId: string): RouteLocationRaw | null =>
  config.value.views.expert ? { name: ROUTES.expert, params: { itemId: itemId.value }, query: { sm: submodelId } } : null;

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
    nameplate: m.nameplate && { key: 'nameplate', is: NameplateTile, props: { fields: m.nameplate.fields, allTo: expertTo(m.nameplate.submodelId) }, wide: true },
    carbon: m.carbon && { key: 'carbon', is: CarbonTile, props: { carbon: m.carbon } },
    technical: m.technical && { key: 'technical', is: TechnicalTile, props: { items: m.technical.items, allTo: expertTo(m.technical.submodelId) } },
    documents: m.documents && { key: 'documents', is: DocumentsTile, props: { items: m.documents.items, allTo: expertTo(m.documents.submodelId) } },
    lifecycle: m.lifecycle && { key: 'lifecycle', is: LifecycleTile, props: { events: m.lifecycle.events } },
    contact: m.contact && { key: 'contact', is: ContactTile, props: { contact: m.contact, serial: m.hero.serial }, wide: true },
    structure: m.structure && { key: 'structure', is: StructureTile, props: { root: m.structure.root, children: m.structure.children, allTo: expertTo(m.structure.submodelId) } },
  };
  const others: TileDef[] = m.others.map((o) => ({ key: `other-${o.submodelId}`, is: OtherTile, props: { title: o.title, items: o.items, allTo: expertTo(o.submodelId) } }));
  const pick = (keys: string[]) => keys.map((k) => by[k]).filter((x): x is TileDef => !!x);
  return {
    desktop: [...pick(['nameplate', 'carbon', 'technical', 'documents', 'lifecycle', 'contact', 'structure']), ...others],
    mobile: [...pick(['carbon', 'nameplate', 'technical', 'documents', 'lifecycle', 'structure']), ...others, ...pick(['contact'])],
  };
});

const heroLine = computed(() => [model.value?.hero.manufacturer, model.value?.hero.family].filter(Boolean).join(' · '));
const mobileKpis = computed(() => (model.value?.kpis ?? []).filter((k) => k.key !== 'co2').slice(0, 2));
const copyText = computed(() => model.value?.hero.assetId ?? model.value?.hero.productLink ?? '');
const pictureLabel = computed(() => t(thumbnailState.value === 'loading' ? 'standard.pictureLoading' : 'standard.picture'));
const showKeyvisual = computed(() => !config.value.branding.logo);
const errorDetail = computed(() => (asset.shellQuery.error.value as Error | null)?.message ?? '');
</script>

<template>
  <div class="page" :class="{ 'has-bar': mobile && state === 'ready' }">
    <ViewerHeader active="standard" :item-id="itemId" />

    <StatePanel v-if="state === 'config' || state === 'loading'" kind="loading" />
    <StatePanel v-else-if="state === 'not-configured'" kind="not-configured" />
    <StatePanel v-else-if="state === 'not-found'" kind="not-found" :item-id="itemId" />
    <StatePanel v-else-if="state === 'error'" kind="error" :detail="errorDetail" @retry="asset.shellQuery.refetch()" />

    <template v-else-if="model">
      <!-- Hero Desktop -->
      <section v-if="!mobile" class="hero">
        <div class="hero__inner">
          <div class="hero__text">
            <div class="hero__titles">
              <span v-if="heroLine" class="hero__line">{{ heroLine }}</span>
              <h1 class="hero__title">{{ model.hero.designation }}</h1>
            </div>
            <div class="hero__serial">
              <span class="eyebrow">{{ t('standard.serial') }}</span>
              <span class="mono hero__serial-value">{{ model.hero.serial }}</span>
            </div>
            <div v-if="model.kpis.length" class="hero__kpis">
              <div v-for="k in model.kpis" :key="k.key" class="kpi">
                <span class="kpi__value">{{ k.value }}</span>
                <span class="kpi__label">{{ t(`standard.kpi.${k.key}`) }}</span>
              </div>
            </div>
            <div class="hero__actions">
              <AvButton size="lg" :loading="downloading" @click="downloadAasx">{{ downloading ? t('standard.downloading') : t('standard.download') }}</AvButton>
            </div>
          </div>
          <div class="hero__media">
            <div class="hero__picture">
              <img v-if="model.hero.thumbnailUrl && !imageFailed" :src="model.hero.thumbnailUrl" :alt="model.hero.designation" @error="imageFailed = true" />
              <ProductPlaceholder v-else :loading="thumbnailState === 'loading'" :label="pictureLabel" />
            </div>
            <div v-if="model.hero.productLink" class="hero__link">
              <IdLinkQr class="hero__qr" :value="model.hero.productLink" :kind="model.hero.assetKind" :label="t('standard.copyAssetId')" @copy="copyAssetId(copyText)" />
              <div class="hero__link-text">
                <span class="eyebrow hero__link-eyebrow">{{ t('standard.productLink') }}</span>
                <a class="mono hero__link-value" :href="model.hero.productLink" target="_blank" rel="noopener">{{ model.hero.productLink }}</a>
                <span class="hero__link-hint">{{ t('standard.clickToCopy') }}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Hero Mobil -->
      <section v-else class="mhero">
        <div class="mhero__titles">
          <span v-if="heroLine" class="mhero__line">{{ heroLine }}</span>
          <h1 class="mhero__title">{{ model.hero.designation }}</h1>
        </div>
        <div class="mhero__serial">
          <span class="eyebrow">{{ t('standard.serial') }}</span>
          <span class="mono mhero__serial-value">{{ model.hero.serial }}</span>
        </div>
        <div class="hero__picture">
          <img v-if="model.hero.thumbnailUrl && !imageFailed" :src="model.hero.thumbnailUrl" :alt="model.hero.designation" @error="imageFailed = true" />
          <ProductPlaceholder v-else :loading="thumbnailState === 'loading'" :label="pictureLabel" />
        </div>
        <div v-if="model.hero.productLink" class="mhero__link">
          <IdLinkQr class="mhero__qr" :value="model.hero.productLink" :kind="model.hero.assetKind" :label="t('standard.copyAssetId')" @copy="copyAssetId(copyText)" />
          <div class="mhero__link-text">
            <span class="eyebrow hero__link-eyebrow">{{ t('standard.productLink') }}</span>
            <span class="mono mhero__link-value">{{ model.hero.productLink }}</span>
            <span class="mhero__hint">{{ t('standard.tapToCopy') }}</span>
          </div>
        </div>
      </section>

      <div v-if="showKeyvisual" aria-hidden="true" class="kv"><img :src="keyvisual" alt="" /></div>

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

        <div v-if="mobile && mobileKpis.length" class="mkpis">
          <component
            :is="k.key === 'documents' ? 'a' : 'div'"
            v-for="k in mobileKpis"
            :key="k.key"
            class="mkpi"
            :href="k.key === 'documents' ? '#dokumente' : undefined"
          >
            <span class="mkpi__value">{{ k.value }}</span>
            <span class="mkpi__label">{{ t(`standard.kpi.${k.key}`) }}{{ k.key === 'documents' ? ' →' : '' }}</span>
          </component>
        </div>

        <div class="grid">
          <component :is="tile.is" v-for="tile in mobile ? tiles.mobile : tiles.desktop" :key="tile.key" v-bind="tile.props" :class="{ 'is-wide': tile.wide }" />
        </div>
      </main>

      <div v-if="mobile" class="mbar">
        <AvButton size="md" :loading="downloading" class="mbar__main" @click="downloadAasx">{{ downloading ? t('standard.downloading') : t('standard.download') }}</AvButton>
      </div>
    </template>

    <ViewerFooter />
  </div>
</template>

<style scoped>
.page {
  min-height: 100vh;
  background: var(--av-bg);
}
.page.has-bar {
  padding-bottom: 96px;
}

/* Hero Desktop */
.hero {
  background: #ffffff;
}
.hero__inner {
  max-width: 1440px;
  margin: 0 auto;
  padding: 72px 32px 40px;
  display: flex;
  flex-wrap: wrap;
  gap: 64px;
  align-items: center;
}
.hero__text {
  flex: 999 1 620px;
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
  font-size: 18px;
  font-weight: 500;
  color: #43454f;
}
.hero__title {
  font-size: 72px;
  line-height: 1.04;
  letter-spacing: -0.03em;
  font-weight: var(--av-heading-strong);
  overflow-wrap: anywhere;
}
.hero__serial {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.hero__serial-value {
  font-size: 30px;
  font-weight: 500;
  letter-spacing: 0.02em;
  overflow-wrap: anywhere;
}
.hero__kpis {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 24px;
  max-width: 760px;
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
  font-size: 34px;
  font-weight: var(--av-heading-strong);
  letter-spacing: -0.02em;
  line-height: 1;
  overflow-wrap: anywhere;
}
.kpi__label {
  font-size: 14px;
  color: #43454f;
}
.hero__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
.hero__media {
  flex: 1 1 420px;
  min-width: 0;
  max-width: 560px;
  position: relative;
}
.hero__picture {
  width: 100%;
  aspect-ratio: 1 / 1;
  background: #efefef;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #43454f;
  font-size: 15px;
}
.hero__picture img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.hero__media:has(.hero__link) {
  margin-bottom: 48px;
}
.hero__link {
  position: absolute;
  left: -32px;
  bottom: -48px;
  background: #ffffff;
  box-shadow: 0 6px 20px rgba(27, 29, 38, 0.09);
  padding: 16px;
  display: flex;
  align-items: center;
  gap: 18px;
  max-width: 420px;
}
.hero__link-text {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
.hero__link-hint {
  font-size: 12px;
  color: #6b6e78;
}
.hero__qr {
  flex: 0 0 120px;
  width: 120px;
}
.hero__link-eyebrow {
  color: var(--av-hero);
}
.hero__link-value {
  font-size: 13px;
  color: #1b1d26;
  word-break: break-all;
  text-decoration: none;
}
.hero__link-value:hover {
  color: #1b1d26;
  text-decoration: underline;
}

/* Hero Mobil */
.mhero__link {
  display: flex;
  align-items: center;
  gap: 16px;
  background: #ffffff;
  box-shadow: 0 6px 20px rgba(27, 29, 38, 0.09);
  padding: 14px;
}
.mhero__qr {
  flex: 0 0 112px;
  width: 112px;
}
.mhero__link-text {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
.mhero__link-value {
  font-size: 12px;
  color: #1b1d26;
  word-break: break-all;
}
.mhero__hint {
  font-size: 12px;
  color: #6b6e78;
}

.mhero {
  background: #ffffff;
  padding: 28px 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}
.mhero__titles {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.mhero__line {
  font-size: 15px;
  font-weight: 500;
  color: #43454f;
}
.mhero__title {
  font-size: 44px;
  line-height: 1.02;
  letter-spacing: -0.03em;
  font-weight: var(--av-heading-strong);
  hyphens: auto;
  overflow-wrap: anywhere;
}
.mhero__serial {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.mhero__serial-value {
  font-size: 20px;
  font-weight: 500;
  overflow-wrap: anywhere;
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

/* Inhalt */
.main {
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
  color: #43454f;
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
}
@media (min-width: 1100px) {
  .grid > .is-wide {
    grid-column: span 2;
  }
}

/* Mobil */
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
  color: #1b1d26;
  display: flex;
  flex-direction: column;
  gap: 6px;
  border-top: 2px solid var(--av-primary);
}
.mkpi:hover {
  color: #1b1d26;
}
.mkpi__value {
  font-size: 30px;
  font-weight: var(--av-heading-strong);
  letter-spacing: -0.02em;
  line-height: 1;
}
.mkpi__label {
  font-size: 14px;
  color: #43454f;
}
.mbar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 20;
  background: #ffffff;
  border-top: 1px solid #e3e4e7;
  padding: 12px 20px 24px;
  display: flex;
  gap: 10px;
}
.mbar__main.v-btn {
  flex: 1 1 auto;
  min-width: 0;
  padding-left: 16px;
  padding-right: 16px;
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
