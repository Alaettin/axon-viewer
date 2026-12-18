<script setup lang="ts">
/** Live-Vorschau aus dem Board „Backoffice“: dieselben Werte, die der Viewer als Tokens bekommt. */
import { computed, watchEffect } from 'vue';
import { useI18n } from 'vue-i18n';
import { brandingCssVars, brandingWeights, type Branding } from '@axon-viewer/shared';
import { ensureFontLoaded } from '../../composables/useBranding';
import { uploadUrl } from '../../api/viewerApi';
import PoweredBy from '../viewer/PoweredBy.vue';

const props = defineProps<{ branding: Branding; device: 'desktop' | 'mobile'; expert: boolean; poweredBy: boolean }>();
const { t } = useI18n();

watchEffect(() => {
  for (const [font, weights] of Object.entries(brandingWeights(props.branding))) ensureFontLoaded(font, weights);
});

const vars = computed(() => brandingCssVars(props.branding));
const desktop = computed(() => props.device === 'desktop');
</script>

<template>
  <div class="pv-stage">
    <div class="pv" :class="{ 'is-mobile': !desktop }" :style="vars" data-testid="branding-preview">
      <div class="pv__bar">
        <img v-if="branding.logo" :src="uploadUrl(branding.logo)" alt="Logo" class="pv__logo-img" />
        <span v-else class="pv__logo">AXON</span>
        <span v-if="expert" class="pv__switch"><span class="is-on">{{ t('common.business') }}</span><span>{{ t('common.expert') }}</span></span>
      </div>
      <div class="pv__hero">
        <span class="pv__eyebrow">{{ t('backoffice.branding.previewEyebrow') }}</span>
        <span class="pv__h1">{{ t('backoffice.branding.previewTitle') }}</span>
        <span class="pv__serial">VNDP77EV202504291</span>
        <span class="pv__btn">{{ t('backoffice.branding.previewButton') }}</span>
      </div>
      <div class="pv__grid">
        <div class="pv__card is-accent">
          <span class="pv__muted">{{ t('backoffice.branding.previewNameplate') }}</span>
          <span class="pv__big">{{ t('backoffice.branding.previewMaker') }}</span>
          <span class="pv__muted">{{ t('backoffice.branding.previewVersions') }}</span>
        </div>
        <div class="pv__card is-hero">
          <span class="pv__muted">{{ t('standard.carbon.title') }}</span>
          <span class="pv__num">5,19</span>
          <span class="pv__small">{{ t('backoffice.branding.previewPerPiece') }}</span>
        </div>
        <div class="pv__card">
          <span class="pv__muted">{{ t('backoffice.branding.previewDocs') }}</span>
          <span class="pv__doc">{{ t('backoffice.branding.previewManual') }}</span>
          <span class="pv__doc">{{ t('backoffice.branding.previewSheet') }}</span>
          <span class="pv__link">{{ t('backoffice.branding.previewAllDocs') }}</span>
        </div>
      </div>
      <div v-if="poweredBy" class="pv__foot"><PoweredBy :height="10" /></div>
    </div>
  </div>
</template>

<style scoped>
.pv-stage {
  background: #d5d6db;
  padding: 24px;
  display: flex;
  justify-content: center;
}
.pv {
  width: 100%;
  max-width: 100%;
  background: var(--av-bg);
  color: var(--av-text);
  font-family: var(--av-font);
  box-shadow: 0 18px 48px rgba(27, 29, 38, 0.13);
  overflow: hidden;
}
.pv.is-mobile {
  width: 340px;
}
.pv__bar {
  background: #ffffff;
  border-bottom: 1px solid #e3e4e7;
  padding: 12px 18px;
  display: flex;
  align-items: center;
  gap: 12px;
}
.pv__logo {
  font-size: 15px;
  font-weight: 800;
  letter-spacing: 0.06em;
  color: var(--av-hero);
  border: 2px solid var(--av-hero);
  padding: 3px 8px;
}
.pv__logo-img {
  height: 26px;
  width: auto;
  max-width: 160px;
  object-fit: contain;
}
.pv__switch {
  margin-left: auto;
  display: flex;
  gap: 2px;
  padding: 3px;
  background: var(--av-bg);
  border-radius: var(--av-button-radius);
}
.pv__switch span {
  padding: 4px 10px;
  font-size: 11px;
  border-radius: var(--av-button-radius);
}
.pv__switch .is-on {
  background: #ffffff;
  font-weight: 700;
}
.pv__hero {
  background: var(--av-hero);
  color: var(--av-on-hero);
  padding: 28px 24px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.pv.is-mobile .pv__hero {
  padding: 22px 18px;
}
.pv__eyebrow {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  opacity: 0.85;
}
.pv__h1 {
  font-family: var(--av-font-heading);
  font-size: 30px;
  line-height: 1.05;
  font-weight: var(--av-heading-weight);
  letter-spacing: -0.02em;
}
.pv.is-mobile .pv__h1 {
  font-size: 24px;
}
.pv__serial {
  font-family: ui-monospace, Menlo, monospace;
  font-size: 13px;
  opacity: 0.9;
}
.pv__btn {
  margin-top: 6px;
  align-self: flex-start;
  background: var(--av-primary);
  color: var(--av-on-primary);
  font-size: 13px;
  font-weight: 700;
  padding: 10px 18px;
  border-radius: var(--av-button-radius);
}
.pv__grid {
  padding: 16px;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}
.pv.is-mobile .pv__grid {
  grid-template-columns: minmax(0, 1fr);
}
.pv__card {
  background: #ffffff;
  border-radius: var(--av-card-radius);
  box-shadow: var(--av-shadow);
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.pv__card.is-accent {
  border-top: 3px solid var(--av-primary);
}
.pv__card.is-hero {
  background: var(--av-hero);
  color: var(--av-on-hero);
  gap: 4px;
}
.pv__muted {
  font-size: 12px;
  opacity: 0.75;
}
.pv__card.is-hero .pv__muted {
  opacity: 0.85;
}
.pv__big {
  font-family: var(--av-font-heading);
  font-size: 18px;
  font-weight: var(--av-heading-weight);
}
.pv__num {
  font-family: var(--av-font-heading);
  font-size: 30px;
  font-weight: 800;
  letter-spacing: -0.03em;
}
.pv__small {
  font-size: 12px;
}
.pv__doc {
  font-size: 13px;
  font-weight: 600;
}
.pv__link {
  font-size: 13px;
  font-weight: 700;
  color: var(--av-link);
}
.pv__foot {
  padding: 10px 16px 14px;
  font-size: 11px;
  opacity: 0.7;
  text-align: center;
}
</style>
