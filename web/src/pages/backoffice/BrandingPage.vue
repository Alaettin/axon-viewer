<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import {
  BUTTON_SHAPES,
  FONTS,
  HEADING_WEIGHTS,
  PRESETS,
  RADII,
  SHADOWS,
  brandingCssVars,
  contrastRatio,
  contrastTone,
  fontStack,
  buttonTextColor,
  type Branding,
  type Preset,
} from '@axon-viewer/shared';
import BoPageHead from '../../components/backoffice/BoPageHead.vue';
import BrandingPreview from '../../components/backoffice/BrandingPreview.vue';
import AvBadge from '../../components/ds/AvBadge.vue';
import AvButton from '../../components/ds/AvButton.vue';
import AvSelect from '../../components/ds/AvSelect.vue';
import { useAdminStore } from '../../di/inject';
import { uploadUrl, type UploadSlot } from '../../api/viewerApi';
import { ensureFontLoaded } from '../../composables/useBranding';
import { notify } from '../../composables/useNotify';

const { t } = useI18n();
const admin = useAdminStore();
const draft = computed(() => admin.draft.value!);
const b = computed(() => draft.value.branding);

type ValueKey = Exclude<keyof Branding, 'preset' | 'logo' | 'logoDark' | 'favicon'>;
const VALUE_KEYS: ValueKey[] = ['primary', 'hero', 'bg', 'text', 'link', 'font', 'headingWeight', 'radius', 'buttonShape', 'shadow'];

const sameAs = (p: Preset) => VALUE_KEYS.every((k) => String(p.values[k]).toUpperCase() === String(b.value[k]).toUpperCase());
/** Vorlage gilt nur, solange alle Werte ihr entsprechen; jede Änderung macht daraus eine eigene Gestaltung */
const activePreset = computed(() => PRESETS.find(sameAs)?.id ?? null);
watch(activePreset, (id) => {
  if (b.value.preset !== id) b.value.preset = id;
}, { immediate: true });

function applyPreset(p: Preset) {
  Object.assign(b.value, p.values, { preset: p.id });
}

const COLOR_KEYS = ['primary', 'hero', 'bg', 'text', 'link'] as const;
function setColor(key: (typeof COLOR_KEYS)[number], e: Event) {
  b.value[key] = (e.target as HTMLInputElement).value.toUpperCase();
}

const buttonContrast = computed(() => {
  const on = buttonTextColor(b.value.primary);
  return { ...on, tone: contrastTone(on.ratio) };
});
const linkContrast = computed(() => {
  const ratio = contrastRatio(b.value.link, b.value.bg);
  return { ratio, tone: contrastTone(ratio) };
});
const ratioText = (r: number) => r.toFixed(1).replace('.', t('backoffice.branding.decimal'));
const toneLabel = (tone: string) => (tone === 'success' ? t('backoffice.branding.contrastOk') : tone === 'warning' ? t('backoffice.branding.contrastLarge') : t('backoffice.branding.contrastLow'));

const fontOptions = FONTS.map((f) => ({ value: f, label: f }));
const weightOptions = HEADING_WEIGHTS.map((w) => ({ value: w, label: t(`backoffice.branding.weights.${w}`) }));
for (const f of FONTS) ensureFontLoaded(f);

const shapeGroups = computed(() => [
  { key: 'radius' as const, label: t('backoffice.branding.cardCorners'), opts: RADII.map((v) => ({ v, label: t(`backoffice.branding.corner.${v}`) })) },
  { key: 'buttonShape' as const, label: t('backoffice.branding.buttons'), opts: BUTTON_SHAPES.map((v) => ({ v, label: t(`backoffice.branding.shape.${v}`) })) },
  { key: 'shadow' as const, label: t('backoffice.branding.shadow'), opts: SHADOWS.map((v) => ({ v, label: t(`backoffice.branding.shadows.${v}`) })) },
]);
function setShape(key: 'radius' | 'buttonShape' | 'shadow', v: string) {
  (b.value as Record<string, unknown>)[key] = v;
}

const device = ref<'desktop' | 'mobile'>('desktop');

const SLOTS: { slot: UploadSlot; label: string; accept: string }[] = [
  { slot: 'logo', label: 'backoffice.branding.logo', accept: '.svg,.png,.jpg,.jpeg,.webp' },
  { slot: 'logoDark', label: 'backoffice.branding.logoDark', accept: '.svg,.png,.jpg,.jpeg,.webp' },
  { slot: 'favicon', label: 'backoffice.branding.favicon', accept: '.svg,.png,.ico' },
];
const uploading = ref<UploadSlot | null>(null);
async function onFile(slot: UploadSlot, e: Event) {
  const input = e.target as HTMLInputElement;
  // FileList vor dem Zurücksetzen sichern: value = '' leert die Liste
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  uploading.value = slot;
  try {
    await admin.upload(slot, file);
  } catch (err) {
    notify(`${t('backoffice.branding.uploadFailed')}: ${(err as Error).message}`, 'error');
  } finally {
    uploading.value = null;
  }
}
async function removeFile(slot: UploadSlot) {
  try {
    await admin.removeUpload(slot);
  } catch (err) {
    notify((err as Error).message, 'error');
  }
}

function exportTokens() {
  const data = { branding: b.value, cssVariables: brandingCssVars(b.value) };
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'axon-viewer-tokens.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
</script>

<template>
  <BoPageHead :eyebrow="t('backoffice.branding.eyebrow')" :title="t('backoffice.branding.title')" :sub="t('backoffice.branding.scope')">
    <template #actions>
      <AvButton variant="outline" @click="exportTokens">{{ t('backoffice.branding.export') }}</AvButton>
    </template>
  </BoPageHead>

  <section :aria-label="t('backoffice.branding.presets')" class="bo-card">
    <div class="presets-head">
      <span class="presets-head__title">{{ t('backoffice.branding.presets') }}</span>
      <span class="presets-head__hint">{{ t('backoffice.branding.presetsHint') }}</span>
    </div>
    <div class="chips">
      <button
        v-for="p in PRESETS"
        :key="p.id"
        type="button"
        class="chip"
        :class="{ 'is-on': activePreset === p.id }"
        :aria-pressed="activePreset === p.id"
        @click="applyPreset(p)"
      >
        <span aria-hidden="true" class="chip__sw"><span :style="{ background: p.values.primary }" /><span :style="{ background: p.values.hero }" /></span>
        {{ p.name }}
      </button>
      <span class="chip is-static" :class="{ 'is-on': !activePreset }" :aria-current="!activePreset ? 'true' : undefined">
        <span aria-hidden="true" class="chip__sw"><span :style="{ background: b.primary }" /><span :style="{ background: b.hero }" /></span>
        {{ t('backoffice.branding.custom') }}
      </span>
    </div>
  </section>

  <div class="layout">
    <div class="controls">
      <section class="bo-card">
        <h2 class="bo-card__title">{{ t('backoffice.branding.colors') }}</h2>
        <div v-for="k in COLOR_KEYS" :key="k" class="color">
          <input :id="`c-${k}`" type="color" :value="b[k].toLowerCase()" @input="setColor(k, $event)" />
          <label :for="`c-${k}`" class="color__label">
            <span class="color__name">{{ t(`backoffice.branding.color.${k}.label`) }}</span>
            <span class="color__hint">{{ t(`backoffice.branding.color.${k}.hint`) }}</span>
          </label>
          <span class="mono color__hex">{{ b[k].toUpperCase() }}</span>
        </div>
        <div class="contrast">
          <AvBadge :tone="buttonContrast.tone" dot>{{ toneLabel(buttonContrast.tone) }}</AvBadge>
          <span class="contrast__text">{{ t('backoffice.branding.buttonText', { on: buttonContrast.isWhite ? t('backoffice.branding.onWhite') : t('backoffice.branding.onDark'), ratio: ratioText(buttonContrast.ratio) }) }}</span>
        </div>
        <div class="contrast is-second">
          <AvBadge :tone="linkContrast.tone" dot>{{ toneLabel(linkContrast.tone) }}</AvBadge>
          <span class="contrast__text">{{ t('backoffice.branding.linkText', { ratio: ratioText(linkContrast.ratio) }) }}</span>
        </div>
      </section>

      <section class="bo-card">
        <h2 class="bo-card__title">{{ t('backoffice.branding.typography') }}</h2>
        <div class="two">
          <div class="field">
            <label for="font" class="field__label">{{ t('backoffice.branding.font') }}</label>
            <AvSelect id="font" v-model="b.font" :options="fontOptions" />
          </div>
          <div class="field">
            <label for="wt" class="field__label">{{ t('backoffice.branding.headings') }}</label>
            <AvSelect id="wt" v-model="b.headingWeight" :options="weightOptions" />
          </div>
        </div>
        <span class="sample" :style="{ fontFamily: fontStack(b.font), fontWeight: b.headingWeight }">{{ t('backoffice.branding.sample') }}</span>
      </section>

      <section class="bo-card is-shapes">
        <h2 class="bo-card__title">{{ t('backoffice.branding.shapes') }}</h2>
        <div v-for="g in shapeGroups" :key="g.key" role="group" :aria-label="g.label" class="shape">
          <span class="field__label">{{ g.label }}</span>
          <div class="seg-group shape__opts">
            <button
              v-for="o in g.opts"
              :key="o.v"
              type="button"
              class="seg"
              :class="{ 'is-active': b[g.key] === o.v }"
              :aria-pressed="b[g.key] === o.v"
              @click="setShape(g.key, o.v)"
            >
              {{ o.label }}
            </button>
          </div>
        </div>
      </section>

      <section class="bo-card">
        <h2 class="bo-card__title">{{ t('backoffice.branding.logos') }}</h2>
        <div v-for="s in SLOTS" :key="s.slot" class="upload">
          <div class="upload__slot" :class="{ 'is-dark': s.slot === 'logoDark', 'is-icon': s.slot === 'favicon' }">
            <img v-if="b[s.slot]" :src="uploadUrl(b[s.slot]!)" :alt="t(s.label)" />
            <span v-else>{{ t(s.label) }}</span>
          </div>
          <div class="upload__actions">
            <span class="upload__label">{{ t(s.label) }}</span>
            <div class="upload__buttons">
              <input :id="`up-${s.slot}`" type="file" class="sr" :accept="s.accept" @change="onFile(s.slot, $event)" />
              <label :for="`up-${s.slot}`" class="upload__btn" :class="{ 'is-busy': uploading === s.slot }">{{ b[s.slot] ? t('backoffice.branding.replace') : t('backoffice.branding.upload') }}</label>
              <button v-if="b[s.slot]" type="button" class="upload__remove" @click="removeFile(s.slot)">{{ t('backoffice.branding.remove') }}</button>
            </div>
          </div>
        </div>
      </section>
    </div>

    <section :aria-label="t('backoffice.branding.preview')" class="preview">
      <div class="preview__head">
        <span class="preview__title">{{ t('backoffice.branding.preview') }}</span>
        <div role="group" :aria-label="t('backoffice.branding.device')" class="seg-group preview__devices">
          <button type="button" class="seg" :class="{ 'is-active': device === 'desktop' }" :aria-pressed="device === 'desktop'" @click="device = 'desktop'">{{ t('backoffice.branding.desktop') }}</button>
          <button type="button" class="seg" :class="{ 'is-active': device === 'mobile' }" :aria-pressed="device === 'mobile'" @click="device = 'mobile'">{{ t('backoffice.branding.mobile') }}</button>
        </div>
      </div>
      <BrandingPreview :branding="b" :device="device" :expert="draft.views.expert" :powered-by="draft.views.poweredBy" />
      <span class="preview__hint">{{ t('backoffice.branding.previewHint') }}</span>
    </section>
  </div>
</template>

<style scoped>
.presets-head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px;
  align-items: baseline;
}
.presets-head__title {
  font-size: 16px;
  font-weight: 700;
}
.presets-head__hint {
  font-size: 13px;
  color: #43454f;
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.chip {
  all: unset;
  box-sizing: border-box;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 40px;
  padding: 0 14px;
  border-radius: 999px;
  font-size: 14px;
  font-family: var(--av-font);
  border: 1px solid #cbccd2;
  background: #ffffff;
  font-weight: 500;
}
.chip.is-on {
  border: 2px solid #00a587;
  background: #e5f6f2;
  font-weight: 700;
}
.chip.is-static {
  cursor: default;
  border-style: dashed;
}
.chip.is-static.is-on {
  border-style: solid;
}
.chip:focus-visible {
  outline: 2px solid #1c5db3;
  outline-offset: 2px;
}
.chip__sw {
  display: flex;
}
.chip__sw span {
  width: 14px;
  height: 14px;
}

.layout {
  display: flex;
  flex-wrap: wrap;
  gap: 24px;
  align-items: flex-start;
}
.controls {
  flex: 1 1 380px;
  max-width: 460px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.color {
  display: flex;
  align-items: center;
  gap: 12px;
}
.color input[type='color'] {
  width: 44px;
  height: 36px;
  border: 1px solid #cbccd2;
  padding: 2px;
  background: #fff;
  cursor: pointer;
  flex: 0 0 auto;
}
.color__label {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  gap: 1px;
  cursor: pointer;
}
.color__name {
  font-size: 14px;
  font-weight: 600;
}
.color__hint {
  font-size: 12px;
  color: #43454f;
}
.color__hex {
  font-size: 13px;
  color: #43454f;
}
.contrast {
  display: flex;
  align-items: center;
  gap: 10px;
  padding-top: 12px;
  border-top: 1px solid #e3e4e7;
  flex-wrap: wrap;
}
.contrast.is-second {
  border-top: none;
  padding-top: 0;
}
.contrast__text {
  font-size: 13px;
  color: #43454f;
}
.two {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.field__label {
  font-size: 13px;
  font-weight: 600;
}
.sample {
  font-size: 26px;
  letter-spacing: -0.01em;
}
.bo-card.is-shapes {
  gap: 16px;
}
.shape {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.shape__opts {
  width: fit-content;
  flex-wrap: wrap;
}
.shape__opts .seg {
  height: 34px;
  padding: 0 14px;
}
.upload {
  display: flex;
  gap: 12px;
  align-items: center;
}
.upload__slot {
  flex: 0 0 160px;
  height: 72px;
  background: #efefef;
  border: 1px dashed #cbccd2;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  color: #43454f;
  text-align: center;
  padding: 8px;
}
.upload__slot.is-dark {
  background: #1b1d26;
  color: #c4c6cf;
}
.upload__slot.is-icon {
  flex-basis: 72px;
}
.upload__slot img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
}
.upload__actions {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
.upload__label {
  font-size: 13px;
  font-weight: 600;
}
.upload__buttons {
  display: flex;
  gap: 12px;
  align-items: center;
}
.upload__btn,
.upload__remove {
  all: unset;
  cursor: pointer;
  font-size: 14px;
  font-weight: 600;
  color: #00846d;
}
.upload__btn:hover,
.upload__remove:hover {
  color: #006353;
}
.upload__btn.is-busy {
  opacity: 0.5;
  pointer-events: none;
}
.upload__remove {
  color: #c93c3c;
}
input.sr:focus-visible + .upload__btn,
.upload__remove:focus-visible {
  outline: 2px solid #1c5db3;
  outline-offset: 2px;
}

.preview {
  flex: 999 1 520px;
  min-width: 0;
  position: sticky;
  top: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.preview__head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.preview__title {
  font-size: 16px;
  font-weight: 700;
}
.preview__devices {
  background: #e3e4e7;
}
.preview__devices .seg {
  height: 34px;
  padding: 0 14px;
}
.preview__hint {
  font-size: 13px;
  color: #43454f;
}
</style>
