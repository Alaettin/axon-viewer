<script setup lang="ts">
/**
 * Kopfbereich der Business-Ansicht in drei Varianten (Backoffice „Kopf“):
 * stage = Bühne (Bild auf ruhiger Fläche, QR darunter), band = Farbfläche mit überstehender Bildkarte,
 * compact = Steckbriefzeile. Fehlende Werte zeigt er als Skelett, solange eine Kopfquelle lädt,
 * nie als Ersatzwert. Das Produktbild wird nie über seine natürliche Größe gezogen.
 * Viewer und Vorschau im Backoffice nutzen dasselbe Bauteil.
 */
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { mdiDownload } from '@mdi/js';
import type { HeaderVariant } from '@axon-viewer/shared';
import IdLinkQr from './IdLinkQr.vue';
import ProductPlaceholder from './ProductPlaceholder.vue';
import type { StandardModel } from '../../domain/standardModel';
import { isAbsoluteUrl } from '../../domain/aasHelpers';
import type { ResolvedKpi } from '../../domain/headerModel';

const props = withDefaults(
  defineProps<{
    hero: StandardModel['hero'];
    kpis: ResolvedKpi[];
    mobile: boolean;
    serialLabel: string;
    variant?: HeaderVariant;
    downloading?: boolean;
    thumbnailState: 'loading' | 'image' | 'none';
    banner: { src: string; own: boolean } | null;
  }>(),
  { variant: 'stage' },
);
const emit = defineEmits<{ download: []; copy: [] }>();
const { t } = useI18n();

const imageFailed = ref(false);
watch(
  () => props.hero.thumbnailUrl,
  () => (imageFailed.value = false),
);
const heroLine = computed(() => [props.hero.manufacturer, props.hero.family].filter(Boolean).join(' · '));
const kpiLabel = (k: ResolvedKpi) => k.label ?? t(`standard.kpi.${k.builtin}`);
const pending = computed(() => !!props.hero.pending);
const showImage = computed(() => !!props.hero.thumbnailUrl && !imageFailed.value);
/* ID-Link: die Asset-ID, klickbar nur als http(s)-Adresse; angezeigt ohne Schema und Schrägstrich am Ende */
const idLink = computed(() => props.hero.assetId?.trim() || undefined);
const idLinkHref = computed(() => (idLink.value && isAbsoluteUrl(idLink.value) ? idLink.value : undefined));
const linkText = computed(() => idLink.value?.replace(/^https?:\/\//i, '').replace(/\/$/, ''));
const downloadLabel = computed(() => t(props.downloading ? 'standard.downloading' : 'standard.download'));
</script>

<template>
  <div class="ph" :class="[`is-${variant}`, { 'is-mobile': mobile, 'is-pending': pending, 'has-banner': !!banner }]" :data-variant="variant">
    <section class="hero" :aria-busy="pending || undefined">
      <div class="hero__inner">
        <div class="hero__text">
          <span v-if="heroLine" class="hero__line">{{ heroLine }}</span>
          <span v-else-if="pending" class="av-sk sk--line" aria-hidden="true" />

          <h1 v-if="hero.designation" class="hero__title">{{ hero.designation }}</h1>
          <span v-else class="av-sk sk--title" aria-hidden="true" />

          <div class="hero__facts">
            <div v-if="hero.serial && variant !== 'band'" class="hero__serial">
              <span class="eyebrow">{{ serialLabel }}</span>
              <span class="mono hero__serial-value" data-test="hero-serial">{{ hero.serial }}</span>
            </div>
            <span v-else-if="pending && variant !== 'band'" class="av-sk sk--fact" aria-hidden="true" />
            <template v-if="!mobile">
              <div v-for="k in kpis" :key="k.key" class="kpi">
                <span class="kpi__value">{{ k.value }}</span>
                <span class="kpi__label">{{ kpiLabel(k) }}</span>
              </div>
            </template>
          </div>

          <div v-if="variant !== 'compact' || mobile" class="hero__actions">
            <button type="button" class="pill is-primary" data-test="download" :disabled="downloading" :title="downloadLabel" :aria-label="downloadLabel" @click="emit('download')">
              <v-progress-circular v-if="downloading" indeterminate size="18" width="2" />
              <svg v-else viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiDownload" /></svg>
              <!-- Kompakt mobil steht der Knopf neben dem Bild: kurze Beschriftung, die lange im Tooltip -->
              <span>{{ variant === 'compact' && mobile && !downloading ? t('standard.documents.downloadShort') : downloadLabel }}</span>
            </button>
          </div>
          <p v-if="pending" class="hero__status">{{ t('standard.headerLoading') }}</p>
        </div>

        <figure class="hero__media">
          <div class="hero__picture">
            <img v-if="showImage" :src="hero.thumbnailUrl" :alt="hero.designation ?? ''" @error="imageFailed = true" />
            <span v-else-if="thumbnailState === 'loading'" class="av-sk sk--picture" :aria-label="t('standard.pictureLoading')" role="img" />
            <ProductPlaceholder v-else :loading="false" :label="t('standard.picture')" />
          </div>
          <figcaption v-if="idLink || (variant === 'band' && hero.serial)" class="hero__caption">
            <div v-if="variant === 'band' && hero.serial" class="hero__serial">
              <span class="eyebrow">{{ serialLabel }}</span>
              <span class="mono hero__serial-value" data-test="hero-serial">{{ hero.serial }}</span>
            </div>
            <IdLinkQr v-if="idLink" class="hero__qr" :value="idLink" :kind="hero.assetKind" :label="t('standard.copyAssetId')" @copy="emit('copy')" />
            <span v-if="variant === 'stage' && idLink" class="hero__link" data-test="id-link">
              {{ t('standard.idLinkNote') }}<br />
              <a v-if="idLinkHref" :href="idLinkHref" target="_blank" rel="noopener">{{ linkText }}</a>
              <span v-else class="mono">{{ linkText }}</span>
            </span>
          </figcaption>
        </figure>

        <button v-if="variant === 'compact' && !mobile" type="button" class="pill is-primary hero__compact-dl" data-test="download" :disabled="downloading" :title="downloadLabel" @click="emit('download')">
          <v-progress-circular v-if="downloading" indeterminate size="18" width="2" />
          <svg v-else viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiDownload" /></svg>
          <span>{{ downloadLabel }}</span>
        </button>
      </div>
    </section>

    <div v-if="banner" aria-hidden="true" class="kv" :class="{ 'is-own': banner.own }" data-test="banner"><img :src="banner.src" alt="" /></div>

    <div v-if="mobile && kpis.length" class="mkpis">
      <component :is="k.builtin === 'documents' ? 'a' : 'div'" v-for="k in kpis" :key="k.key" class="mkpi" :href="k.builtin === 'documents' ? '#dokumente' : undefined">
        <span class="mkpi__value">{{ k.value }}</span>
        <span class="mkpi__label">{{ kpiLabel(k) }}</span>
      </component>
    </div>
  </div>
</template>

<style scoped>
.hero {
  background: #ffffff;
}
.hero__inner {
  max-width: 1440px;
  margin: 0 auto;
  padding: 56px 32px;
  display: flex;
  gap: 56px;
  align-items: stretch;
}
.hero__text {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.hero__line {
  font-size: 13px;
  font-weight: 700;
  letter-spacing: var(--av-eyebrow-tracking);
  text-transform: uppercase;
  color: var(--av-link);
}
.hero__title {
  font-size: var(--av-title-size);
  line-height: 1.05;
  letter-spacing: -0.025em;
  font-weight: var(--av-heading-strong);
  overflow-wrap: anywhere;
}
.hero__facts {
  display: flex;
  flex-wrap: wrap;
  gap: 20px 40px;
  padding-top: 4px;
}
.hero__serial {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
.hero__serial-value {
  font-size: 20px;
  overflow-wrap: anywhere;
}
.kpi {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  padding-left: 16px;
  border-left: 2px solid var(--av-primary);
}
.kpi__value {
  font-family: var(--av-font-heading);
  font-size: 28px;
  font-weight: var(--av-heading-strong);
  letter-spacing: -0.02em;
  line-height: 1;
}
.kpi__label {
  font-size: 13px;
  color: var(--av-muted);
}
.hero__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: auto;
  padding-top: 12px;
}
.hero__status {
  margin: 0;
  font-size: 14px;
  color: var(--av-muted);
}

/* Knöpfe als Pillen */
.pill {
  all: unset;
  box-sizing: border-box;
  cursor: pointer;
  height: 48px;
  padding: 0 22px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  border-radius: var(--av-button-radius);
  font-weight: 700;
  font-size: 15px;
  white-space: nowrap;
  transition:
    background 160ms var(--av-ease),
    color 160ms var(--av-ease);
}
.pill svg {
  width: 20px;
  height: 20px;
  fill: currentColor;
}
.pill.is-primary {
  background: var(--av-primary);
  color: var(--av-on-primary);
}
.pill.is-primary:hover {
  background: var(--av-primary-hover);
}
.pill.is-ghost {
  border: 1px solid currentColor;
  color: var(--av-text);
  font-weight: 600;
}
.pill.is-ghost:hover {
  background: var(--av-primary-tint);
}
.pill:disabled {
  cursor: progress;
}
.pill:focus-visible {
  outline: 2px solid var(--av-hero);
  outline-offset: 3px;
}

/* Bild: ruhige Fläche, natürliche Größe als Obergrenze */
.hero__media {
  margin: 0;
  flex: 0 0 400px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.hero__picture {
  height: 340px;
  background: #f7f7f8;
  border-bottom: 1px solid var(--av-line);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  box-sizing: border-box;
  color: var(--av-muted);
  font-size: 15px;
}
.hero__picture img {
  max-width: 100%;
  max-height: 100%;
  width: auto;
  height: auto;
  object-fit: contain;
}
.hero__caption {
  display: flex;
  align-items: center;
  gap: 14px;
}
.hero__qr {
  flex: 0 0 auto;
  width: 72px;
}
.hero__link {
  font-size: 13px;
  line-height: 1.5;
  color: var(--av-muted);
  min-width: 0;
  overflow-wrap: anywhere;
}
.hero__link a {
  display: block;
  font-weight: 600;
  color: var(--av-link);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Skelett: Grundform global (.av-sk), hier nur Maße */
.sk--line {
  width: min(280px, 60%);
  height: 14px;
}
.sk--title {
  width: min(520px, 90%);
  height: calc(var(--av-title-size) * 0.9);
}
.sk--fact {
  width: 170px;
  height: 44px;
}
.sk--picture {
  width: 100%;
  height: 100%;
}

/* B: Farbfläche, Bildkarte ragt in den Inhalt */
.is-band .hero {
  background: var(--av-hero);
  color: var(--av-on-hero);
  margin-bottom: 72px;
  --av-text: var(--av-on-hero);
  --av-link: color-mix(in srgb, var(--av-on-hero) 78%, var(--av-hero));
  --av-muted: color-mix(in srgb, var(--av-on-hero) 80%, transparent);
}
.is-band .hero__inner {
  padding-bottom: 56px;
}
.is-band .hero__title {
  color: var(--av-on-hero);
}
.is-band .kpi {
  border-left-color: color-mix(in srgb, var(--av-on-hero) 55%, transparent);
}
.is-band .hero__media {
  flex-basis: 360px;
  background: #ffffff;
  color: #1b1d26;
  box-shadow: 0 8px 24px rgba(27, 29, 38, 0.14);
  margin-bottom: -128px;
  align-self: flex-start;
  gap: 0;
  --av-text: #1b1d26;
  --av-muted: #5e606c;
  /* die Farbfläche hellt --av-link für ihren dunklen Grund auf; auf der weißen Karte wieder dunkel */
  --av-link: #5e606c;
}
/* Mit Banner schließt er direkt an die Farbfläche an; die Karte ragt dann nicht in den Inhalt */
.is-band.has-banner .hero {
  margin-bottom: 0;
}
.is-band.has-banner .hero__media {
  margin-bottom: 0;
}
.is-band .hero__picture {
  height: 280px;
  background: #ffffff;
}
.is-band .hero__caption {
  justify-content: space-between;
  padding: 14px 20px;
}
.is-band .hero__caption .hero__serial-value {
  font-size: 17px;
}
.is-band .hero__qr {
  width: 56px;
}
.is-band .pill.is-ghost {
  color: var(--av-on-hero);
}
.is-band .pill.is-ghost:hover {
  background: color-mix(in srgb, var(--av-on-hero) 14%, transparent);
}
.is-band .av-sk {
  --av-line: color-mix(in srgb, var(--av-on-hero) 22%, transparent);
}

/* C: Kompakt, Steckbriefzeile */
.is-compact .hero__inner {
  padding: 28px 32px;
  gap: 32px;
  align-items: center;
}
.is-compact .hero__media {
  order: -1;
  flex: 0 0 150px;
}
.is-compact .hero__picture {
  height: 150px;
  padding: 12px;
  border-bottom: 0;
}
.is-compact .hero__caption {
  display: none;
}
.is-compact .hero__text {
  gap: 8px;
}
.is-compact .hero__title {
  font-size: calc(var(--av-title-size) * 0.62);
}
.is-compact .hero__facts {
  gap: 12px 28px;
}
.is-compact .hero__serial {
  flex-direction: row;
  align-items: baseline;
  gap: 8px;
}
.is-compact .hero__serial-value {
  font-size: 15px;
}
.is-compact .kpi {
  flex-direction: row;
  align-items: baseline;
  gap: 8px;
  padding-left: 12px;
}
.is-compact .kpi__value {
  font-size: 18px;
}
.is-compact .sk--title {
  height: 40px;
}
.hero__compact-dl {
  flex: 0 0 auto;
}

/* Mobil: Bild oben, Text darunter, volle Breite für den Download */
.is-mobile .hero__inner {
  flex-direction: column;
  padding: 20px 20px 24px;
  gap: 16px;
}
.is-mobile .hero__media {
  order: -1;
  flex: none;
}
.is-mobile .hero__picture {
  height: 220px;
}
.is-mobile .hero__title {
  font-size: calc(var(--av-title-size) * 0.55);
  hyphens: auto;
}
.is-mobile .hero__text {
  gap: 14px;
}
.is-mobile .hero__actions {
  margin-top: 4px;
}
.is-mobile .hero__actions .pill {
  flex: 1 1 auto;
}
.is-mobile .hero__caption {
  display: none;
}
.is-mobile.is-band .hero {
  margin-bottom: 0;
}
.is-mobile.is-band .hero__media {
  margin-bottom: 0;
  align-self: stretch;
}
.is-mobile.is-band .hero__caption {
  display: flex;
}
.is-mobile.is-compact .hero__inner {
  flex-direction: row;
  flex-wrap: wrap;
  align-items: center;
}
.is-mobile.is-compact .hero__media {
  flex: 0 0 96px;
}
.is-mobile.is-compact .hero__picture {
  height: 96px;
  padding: 8px;
}
.is-mobile.is-compact .hero__text {
  flex: 1 1 0;
}
.is-mobile.is-compact .hero__actions {
  flex-basis: 100%;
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
.is-mobile .kv {
  height: 96px;
}
.is-mobile .kv:not(.is-own) img {
  width: 620px;
}

.mkpis {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  padding: 20px 20px 0;
}
.mkpi {
  background: #ffffff;
  box-shadow: var(--av-shadow);
  border-radius: var(--av-card-radius);
  padding: 16px;
  text-decoration: none;
  color: var(--av-text);
  display: flex;
  flex-direction: column;
  gap: 6px;
  border-top: 2px solid var(--av-primary);
  min-width: 0;
}
.mkpi__value {
  font-family: var(--av-font-heading);
  font-size: 26px;
  font-weight: var(--av-heading-strong);
  line-height: 1;
}
.mkpi__label {
  font-size: 13px;
  color: var(--av-muted);
}

@media (max-width: 1023px) {
  .ph:not(.is-mobile) .hero__media {
    flex-basis: 320px;
  }
}
</style>
