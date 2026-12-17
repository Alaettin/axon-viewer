<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { mdiClose, mdiLock } from '@mdi/js';
import {
  BUTTON_SHAPES,
  PRESETS,
  RADII,
  SHADOWS,
  brandingCssVars,
  contrastRatio,
  contrastTone,
  buttonTextColor,
  type PresetValues,
} from '@axon-viewer/shared';
import BoPageHead from '../../components/backoffice/BoPageHead.vue';
import BrandingPreview from '../../components/backoffice/BrandingPreview.vue';
import FontPicker from '../../components/backoffice/FontPicker.vue';
import AvBadge from '../../components/ds/AvBadge.vue';
import AvButton from '../../components/ds/AvButton.vue';
import AvInput from '../../components/ds/AvInput.vue';
import AvSelect from '../../components/ds/AvSelect.vue';
import AvSwitch from '../../components/ds/AvSwitch.vue';
import { useAdminStore } from '../../di/inject';
import { uploadUrl, type UploadSlot } from '../../api/viewerApi';
import { useFontCatalog } from '../../composables/useFontCatalog';
import { notify } from '../../composables/useNotify';
import { confirmDialog } from '../../composables/useConfirm';
import keyvisual from '../../assets/ds/keyvisual.svg';
import { sectionHeadText } from '../../domain/sectionHead';

const { t, locale } = useI18n();
const admin = useAdminStore();
const draft = computed(() => admin.draft.value!);
const b = computed(() => draft.value.branding);

/** Alles Gestalterische einer Vorlage; Logo, Favicon und Banner gehören nicht dazu */
const VALUE_KEYS = Object.keys(PRESETS[0]!.values) as (keyof PresetValues)[];
const valuesOf = (): PresetValues => Object.fromEntries(VALUE_KEYS.map((k) => [k, b.value[k]])) as PresetValues;
const same = (v: PresetValues) => VALUE_KEYS.every((k) => String(v[k]).toUpperCase() === String(b.value[k]).toUpperCase());

/** Vorlage gilt nur, solange alle Werte ihr entsprechen; jede Änderung macht daraus eine eigene Gestaltung */
const activePreset = computed(() => PRESETS.find((p) => same(p.values))?.id ?? admin.presets.value.find((p) => same(p.values))?.id ?? null);
watch(activePreset, (id) => {
  if (b.value.preset !== id) b.value.preset = id;
}, { immediate: true });

function applyPreset(id: string, values: PresetValues) {
  // flache Kopie: alle Werte sind einfache Werte; structuredClone wirft bei Vues reaktiven Proxys (eigene Vorlagen)
  Object.assign(b.value, { ...values }, { preset: id });
}

const saving = ref(false);
const nameOpen = ref(false);
const presetName = ref('');
const nameTaken = computed(() => admin.presets.value.some((p) => p.name.toLowerCase() === presetName.value.trim().toLowerCase()));
const nameClash = computed(() => PRESETS.some((p) => p.name.toLowerCase() === presetName.value.trim().toLowerCase()));
async function savePreset() {
  const name = presetName.value.trim();
  if (!name || nameClash.value) return;
  saving.value = true;
  try {
    const saved = await admin.savePreset(name, valuesOf());
    if (saved) b.value.preset = saved.id;
    notify(t('backoffice.branding.presetSaved', { name }));
    nameOpen.value = false;
    presetName.value = '';
  } catch (err) {
    notify((err as Error).message, 'error');
  } finally {
    saving.value = false;
  }
}
async function deletePreset(id: string, name: string) {
  const ok = await confirmDialog({
    title: t('backoffice.branding.deleteConfirm', { name }),
    text: t('backoffice.branding.deleteText'),
    confirmLabel: t('backoffice.branding.deleteYes'),
    cancelLabel: t('common.cancel'),
    danger: true,
  });
  if (!ok) return;
  try {
    await admin.deletePreset(id);
  } catch (err) {
    notify((err as Error).message, 'error');
  }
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

/* Typografie */
const { fonts, complete: fontsComplete, weightsOf } = useFontCatalog();
const weightOptions = (family: string) => weightsOf(family).map((w) => ({ value: w, label: t(`backoffice.branding.weights.${w}`) }));
/** Hat die neue Schrift das gewählte Gewicht nicht, das nächstliegende nehmen */
function fitWeight(family: string, key: 'headingWeight' | 'bodyWeight') {
  const ws = weightsOf(family);
  if (ws.includes(b.value[key])) return;
  const want = Number(b.value[key]);
  const best = [...ws].sort((x, y) => Math.abs(Number(x) - want) - Math.abs(Number(y) - want))[0];
  if (best) b.value[key] = best as typeof b.value.headingWeight;
}
watch(() => [b.value.headingFont, fonts.value] as const, ([f]) => fitWeight(f, 'headingWeight'));
watch(() => [b.value.bodyFont, fonts.value] as const, ([f]) => fitWeight(f, 'bodyWeight'));
const decimal = (v: number, digits: number) => v.toFixed(digits).replace('.', t('backoffice.branding.decimal'));
const specimenVars = computed(() => brandingCssVars(b.value));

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
    <span class="presets-sub">{{ t('backoffice.branding.presetsBuiltin') }}</span>
    <div class="chips" data-test="builtin-presets">
      <button
        v-for="p in PRESETS"
        :key="p.id"
        type="button"
        class="chip"
        :class="{ 'is-on': activePreset === p.id }"
        :aria-pressed="activePreset === p.id"
        :title="t('backoffice.branding.locked')"
        @click="applyPreset(p.id, p.values)"
      >
        <span aria-hidden="true" class="chip__sw"><span :style="{ background: p.values.primary }" /><span :style="{ background: p.values.hero }" /></span>
        {{ p.name }}
        <svg class="chip__lock" viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiLock" /></svg>
      </button>
    </div>
    <span class="presets-sub">{{ t('backoffice.branding.presetsOwn') }}</span>
    <div class="chips" data-test="own-presets">
      <span v-for="p in admin.presets.value" :key="p.id" class="chip-pair" :class="{ 'is-on': activePreset === p.id }">
        <button type="button" class="chip is-own" :class="{ 'is-on': activePreset === p.id }" :aria-pressed="activePreset === p.id" @click="applyPreset(p.id, p.values)">
          <span aria-hidden="true" class="chip__sw"><span :style="{ background: p.values.primary }" /><span :style="{ background: p.values.hero }" /></span>
          {{ p.name }}
        </button>
        <button type="button" class="chip__del" :aria-label="t('backoffice.branding.deletePreset', { name: p.name })" :title="t('backoffice.branding.deletePreset', { name: p.name })" @click="deletePreset(p.id, p.name)">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiClose" /></svg>
        </button>
      </span>
      <span v-if="!admin.presets.value.length" class="presets-empty">{{ t('backoffice.branding.noOwn') }}</span>
      <span class="chip is-static" :class="{ 'is-on': !activePreset }" :aria-current="!activePreset ? 'true' : undefined">
        <span aria-hidden="true" class="chip__sw"><span :style="{ background: b.primary }" /><span :style="{ background: b.hero }" /></span>
        {{ t('backoffice.branding.custom') }}
      </span>
      <AvButton v-if="!nameOpen" size="sm" variant="outline" data-test="save-preset" @click="nameOpen = true">{{ t('backoffice.branding.saveAs') }}</AvButton>
    </div>
    <form v-if="nameOpen" class="preset-form" @submit.prevent="savePreset">
      <label for="preset-name" class="field__label">{{ t('backoffice.branding.presetName') }}</label>
      <div class="preset-form__row">
        <AvInput id="preset-name" v-model="presetName" :invalid="nameClash" autocomplete="off" />
        <AvButton type="submit" size="md" :loading="saving" :disabled="!presetName.trim() || nameClash">{{ t('backoffice.branding.save') }}</AvButton>
        <AvButton size="md" variant="ghost" @click="nameOpen = false">{{ t('backoffice.branding.cancel') }}</AvButton>
      </div>
      <span v-if="nameClash" class="preset-form__hint is-error">{{ t('backoffice.branding.nameBuiltin') }}</span>
      <span v-else-if="nameTaken" class="preset-form__hint">{{ t('backoffice.branding.presetOverwrite') }}</span>
    </form>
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

      <section class="bo-card" data-test="typography">
        <h2 class="bo-card__title">{{ t('backoffice.branding.typography') }}</h2>
        <div class="field">
          <label for="font-heading" class="field__label">{{ t('backoffice.branding.headingFont') }}</label>
          <FontPicker id="font-heading" v-model="b.headingFont" :fonts="fonts" />
        </div>
        <div class="field">
          <label for="wt-heading" class="field__label">{{ t('backoffice.branding.headingWeight') }}</label>
          <AvSelect id="wt-heading" v-model="b.headingWeight" :options="weightOptions(b.headingFont)" />
        </div>
        <div class="field">
          <label for="font-body" class="field__label">{{ t('backoffice.branding.bodyFont') }}</label>
          <FontPicker id="font-body" v-model="b.bodyFont" :fonts="fonts" />
        </div>
        <div class="field">
          <label for="wt-body" class="field__label">{{ t('backoffice.branding.bodyWeight') }}</label>
          <AvSelect id="wt-body" v-model="b.bodyWeight" :options="weightOptions(b.bodyFont)" />
        </div>
        <p v-if="!fontsComplete" class="fonts-note">{{ t('backoffice.branding.fontsOffline') }}</p>
        <div class="slider">
          <label class="field__label" for="sz-title">{{ t('backoffice.branding.titleSize') }} <span class="mono">{{ b.titleSize }} px</span></label>
          <v-slider id="sz-title" v-model="b.titleSize" :min="40" :max="96" :step="1" color="primary" hide-details density="compact" />
        </div>
        <div class="slider">
          <label class="field__label" for="sz-base">{{ t('backoffice.branding.baseSize') }} <span class="mono">{{ b.baseSize }} px</span></label>
          <v-slider id="sz-base" v-model="b.baseSize" :min="14" :max="18" :step="1" show-ticks="always" color="primary" hide-details density="compact" />
        </div>
        <div class="slider">
          <label class="field__label" for="sz-track">{{ t('backoffice.branding.tracking') }} <span class="mono">{{ decimal(b.eyebrowTracking, 2) }} em</span></label>
          <v-slider id="sz-track" v-model="b.eyebrowTracking" :min="0" :max="0.2" :step="0.01" color="primary" hide-details density="compact" />
        </div>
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

      <section class="bo-card" data-test="banner-card">
        <h2 class="bo-card__title">{{ t('backoffice.branding.banner') }}</h2>
        <AvSwitch v-model="b.showBanner" :label="t('backoffice.branding.bannerShow')" :hint="t('backoffice.branding.bannerHint')" />
        <div class="banner-pv" :class="{ 'is-off': !b.showBanner }">
          <img :src="b.banner ? uploadUrl(b.banner) : keyvisual" alt="" :class="{ 'is-own': !!b.banner }" />
        </div>
        <div class="upload__actions">
          <span class="upload__label">{{ t('backoffice.branding.bannerImage') }}</span>
          <div class="upload__buttons">
            <input id="up-banner" type="file" class="sr" accept=".svg,.png,.jpg,.jpeg,.webp" @change="onFile('banner', $event)" />
            <label for="up-banner" class="upload__btn" :class="{ 'is-busy': uploading === 'banner' }">{{ b.banner ? t('backoffice.branding.replace') : t('backoffice.branding.upload') }}</label>
            <button v-if="b.banner" type="button" class="upload__remove" @click="removeFile('banner')">{{ t('backoffice.branding.remove') }}</button>
          </div>
        </div>
      </section>

      <section class="bo-card" data-test="powered-by-card">
        <h2 class="bo-card__title">{{ t('backoffice.branding.poweredByTitle') }}</h2>
        <AvSwitch v-model="draft.footer.poweredBy" :label="t('backoffice.footer.poweredBy')" :hint="t('backoffice.branding.poweredByHint')" data-test="powered-by" />
      </section>
    </div>

    <div class="preview">
      <section :aria-label="t('backoffice.branding.preview')" class="preview__block">
        <div class="preview__head">
          <span class="preview__title">{{ t('backoffice.branding.preview') }}</span>
          <div role="group" :aria-label="t('backoffice.branding.device')" class="seg-group preview__devices">
            <button type="button" class="seg" :class="{ 'is-active': device === 'desktop' }" :aria-pressed="device === 'desktop'" @click="device = 'desktop'">{{ t('backoffice.branding.desktop') }}</button>
            <button type="button" class="seg" :class="{ 'is-active': device === 'mobile' }" :aria-pressed="device === 'mobile'" @click="device = 'mobile'">{{ t('backoffice.branding.mobile') }}</button>
          </div>
        </div>
        <BrandingPreview :branding="b" :device="device" :expert="draft.views.expert" :powered-by="draft.footer.poweredBy" />
        <span class="preview__hint">{{ t('backoffice.branding.previewHint') }}</span>
      </section>

      <section :aria-label="t('backoffice.branding.specimen')" class="bo-card specimen" :style="specimenVars" data-test="specimen">
        <span class="preview__title">{{ t('backoffice.branding.specimen') }}</span>
        <div class="sp-row">
          <span class="sp-tag">H1 · {{ b.headingFont }} {{ b.headingWeight }} · {{ b.titleSize }} px</span>
          <span class="sp-h1">{{ t('backoffice.branding.previewTitle') }}</span>
        </div>
        <div class="sp-row">
          <span class="sp-tag">H2 · 40 px</span>
          <span class="sp-h2">{{ sectionHeadText(draft.sectionHead, locale, t).title }}</span>
        </div>
        <div class="sp-row">
          <span class="sp-tag">{{ t('backoffice.branding.specimenTile') }} · 22 px</span>
          <span class="sp-h3">{{ t('standard.technical.title') }}</span>
        </div>
        <div class="sp-row">
          <span class="sp-tag">Eyebrow · {{ decimal(b.eyebrowTracking, 2) }} em</span>
          <span class="sp-eyebrow">{{ t('standard.serial') }}</span>
        </div>
        <div class="sp-row">
          <span class="sp-tag">{{ t('backoffice.branding.specimenBody') }} · {{ b.bodyFont }} {{ b.bodyWeight }} · {{ b.baseSize }} px</span>
          <p class="sp-body">{{ t('backoffice.branding.specimenText') }}</p>
        </div>
        <div class="sp-row">
          <span class="sp-tag">{{ t('backoffice.branding.specimenFigures') }}</span>
          <span class="sp-kpi">5,19 <small>kg CO₂e</small></span>
          <span class="sp-mono">VNDP77EV202504291</span>
        </div>
        <div class="sp-row">
          <span class="sp-tag">{{ t('backoffice.branding.buttons') }}</span>
          <span class="sp-btn">{{ t('standard.download') }}</span>
        </div>
      </section>
    </div>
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
.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.field__label {
  font-size: 13px;
  font-weight: 600;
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
  display: flex;
  flex-direction: column;
  gap: 24px;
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

.presets-sub {
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: #5c5f6b;
}
.presets-empty {
  font-size: 13px;
  color: #43454f;
  align-self: center;
}
.chip__lock {
  width: 14px;
  height: 14px;
  fill: #82848f;
}
.chip-pair {
  display: inline-flex;
  align-items: stretch;
}
.chip.is-own {
  border-top-right-radius: 0;
  border-bottom-right-radius: 0;
  border-right: none;
}
.chip-pair.is-on .chip.is-own {
  border-right: none;
}
.chip__del {
  all: unset;
  cursor: pointer;
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  border: 1px solid #cbccd2;
  border-radius: 0 999px 999px 0;
  background: #ffffff;
}
.chip-pair.is-on .chip__del {
  border: 2px solid #00a587;
  border-left: 1px solid #00a587;
  background: #e5f6f2;
}
.chip__del svg {
  width: 16px;
  height: 16px;
  fill: #43454f;
}
.chip__del:hover svg {
  fill: #c93c3c;
}
.chip__del:focus-visible {
  outline: 2px solid #1c5db3;
  outline-offset: 2px;
}
.preset-form {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-width: 560px;
}
.preset-form__row {
  display: flex;
  gap: 8px;
  align-items: center;
}
.preset-form__hint {
  font-size: 13px;
  color: #43454f;
}
.preset-form__hint.is-error {
  color: #c93c3c;
}
.fonts-note {
  margin: 0;
  font-size: 13px;
  color: #b45309;
}
.slider {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.slider .field__label {
  display: flex;
  justify-content: space-between;
}
.banner-pv {
  height: 72px;
  background: #ffffff;
  border: 1px solid #e3e4e7;
  overflow: hidden;
  position: relative;
}
.banner-pv.is-off {
  opacity: 0.35;
}
.banner-pv img {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 640px;
  transform: translate(-50%, -50%);
}
.banner-pv img.is-own {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.preview__block {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.specimen {
  gap: 0;
  color: var(--av-text);
}
.specimen .preview__title {
  font-family: 'Raleway', sans-serif;
  margin-bottom: 8px;
}
.sp-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 14px 0;
  border-top: 1px solid #e3e4e7;
  min-width: 0;
}
.sp-tag {
  font-family: 'Raleway', sans-serif;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #82848f;
}
.sp-h1 {
  font-family: var(--av-font-heading);
  font-weight: var(--av-heading-strong);
  font-size: var(--av-title-size);
  line-height: 1.04;
  letter-spacing: -0.03em;
  overflow-wrap: anywhere;
}
.sp-h2 {
  font-family: var(--av-font-heading);
  font-weight: var(--av-heading-weight);
  font-size: 40px;
  line-height: 1.15;
  letter-spacing: -0.02em;
}
.sp-h3 {
  font-family: var(--av-font-heading);
  font-weight: var(--av-heading-weight);
  font-size: 22px;
}
.sp-eyebrow {
  font-family: var(--av-font);
  font-size: 12px;
  font-weight: 600;
  letter-spacing: var(--av-eyebrow-tracking);
  text-transform: uppercase;
  color: var(--av-link);
}
.sp-body {
  margin: 0;
  font-family: var(--av-font);
  font-weight: var(--av-body-weight);
  font-size: var(--av-base-size);
  line-height: 1.55;
  max-width: 62ch;
}
.sp-kpi {
  font-family: var(--av-font-heading);
  font-weight: var(--av-heading-strong);
  font-size: 34px;
  letter-spacing: -0.02em;
}
.sp-kpi small {
  font-family: var(--av-font);
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0;
}
.sp-mono {
  font-family: var(--av-mono);
  font-size: 20px;
}
.sp-btn {
  align-self: flex-start;
  font-family: var(--av-font);
  font-weight: 600;
  font-size: 15px;
  padding: 12px 22px;
  background: var(--av-primary);
  color: var(--av-on-primary);
  border-radius: var(--av-button-radius);
}
</style>
