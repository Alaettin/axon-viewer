<script setup lang="ts">
/**
 * Kopfbereich der Business-Ansicht: Titelzeilen, Seriennummer, Kennzahlen, Download, Produktbild mit QR
 * und Banner. Die Business-Ansicht und die Kopf-Vorschau im Backoffice (Inhalte) nutzen dasselbe Bauteil.
 */
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { mdiDownload } from '@mdi/js';
import IdLinkQr from './IdLinkQr.vue';
import ProductPlaceholder from './ProductPlaceholder.vue';
import type { StandardModel } from '../../domain/standardModel';
import type { ResolvedKpi } from '../../domain/headerModel';

const props = defineProps<{
  hero: StandardModel['hero'];
  kpis: ResolvedKpi[];
  mobile: boolean;
  serialLabel: string;
  downloading?: boolean;
  thumbnailState: 'loading' | 'image' | 'none';
  banner: { src: string; own: boolean } | null;
}>();
const emit = defineEmits<{ download: []; copy: [] }>();
const { t } = useI18n();

const imageFailed = ref(false);
watch(
  () => props.hero.thumbnailUrl,
  () => (imageFailed.value = false),
);
const heroLine = computed(() => [props.hero.manufacturer, props.hero.family].filter(Boolean).join(' · '));
const kpiLabel = (k: ResolvedKpi) => k.label ?? t(`standard.kpi.${k.builtin}`);
const pictureLabel = computed(() => t(props.thumbnailState === 'loading' ? 'standard.pictureLoading' : 'standard.picture'));
</script>

<template>
  <div class="ph">
    <section class="hero" :class="{ 'is-mobile': mobile }">
      <div class="hero__inner">
        <div class="hero__text">
          <div class="hero__titles">
            <span v-if="heroLine" class="hero__line">{{ heroLine }}</span>
            <h1 class="hero__title">{{ hero.designation }}</h1>
          </div>
          <div class="hero__serial-row">
            <div v-if="hero.serial" class="hero__serial">
              <span class="eyebrow">{{ serialLabel }}</span>
              <span class="mono hero__serial-value">{{ hero.serial }}</span>
            </div>
            <button
              v-if="mobile"
              type="button"
              class="dl"
              data-test="download"
              :disabled="downloading"
              :aria-label="downloading ? t('standard.downloading') : t('standard.download')"
              :title="downloading ? t('standard.downloading') : t('standard.download')"
              @click="emit('download')"
            >
              <v-progress-circular v-if="downloading" indeterminate size="22" width="2" />
              <svg v-else viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiDownload" /></svg>
            </button>
          </div>
          <div v-if="!mobile" class="hero__facts">
            <div v-if="kpis.length" class="hero__kpis" :style="{ '--kpi-count': kpis.length }">
              <div v-for="k in kpis" :key="k.key" class="kpi">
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
              @click="emit('download')"
            >
              <v-progress-circular v-if="downloading" indeterminate size="24" width="2" />
              <svg v-else viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiDownload" /></svg>
            </button>
          </div>
        </div>
        <div class="hero__media">
          <div class="hero__picture">
            <img v-if="hero.thumbnailUrl && !imageFailed" :src="hero.thumbnailUrl" :alt="hero.designation" @error="imageFailed = true" />
            <ProductPlaceholder v-else :loading="thumbnailState === 'loading'" :label="pictureLabel" />
            <IdLinkQr
              v-if="hero.productLink"
              class="hero__qr"
              :value="hero.productLink"
              :kind="hero.assetKind"
              :label="t('standard.copyAssetId')"
              @copy="emit('copy')"
            />
          </div>
        </div>
      </div>
    </section>

    <div v-if="banner" aria-hidden="true" class="kv" :class="{ 'is-own': banner.own, 'is-mobile': mobile }" data-test="banner"><img :src="banner.src" alt="" /></div>

    <div v-if="mobile && kpis.length" class="mkpis-wrap">
      <div class="mkpis">
        <component
          :is="k.builtin === 'documents' ? 'a' : 'div'"
          v-for="k in kpis"
          :key="k.key"
          class="mkpi"
          :href="k.builtin === 'documents' ? '#dokumente' : undefined"
        >
          <span class="mkpi__value">{{ k.value }}</span>
          <span class="mkpi__label">{{ kpiLabel(k) }}{{ k.builtin === 'documents' ? ' →' : '' }}</span>
        </component>
      </div>
    </div>
  </div>
</template>

<style scoped>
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

.mkpis-wrap {
  padding: 24px 20px 0;
}
.kv.is-mobile {
  height: 96px;
}
.kv.is-mobile img {
  width: 620px;
}
.kv.is-mobile.is-own img {
  width: 100%;
}
</style>
