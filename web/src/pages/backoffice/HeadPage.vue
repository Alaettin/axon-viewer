<script setup lang="ts">
/** Backoffice „Kopf“: Gestaltung, Angaben und Kennzahlen des Kopfbereichs, mit Vorschau am Beispielprodukt. */
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { HEADER_VARIANTS, KPI_BUILTINS, textIn, type KpiDef, type Slot } from '@axon-viewer/shared';
import BoPageHead from '../../components/backoffice/BoPageHead.vue';
import AasRefPicker from '../../components/backoffice/AasRefPicker.vue';
import EntryForm from '../../components/backoffice/EntryForm.vue';
import EntryRow from '../../components/backoffice/EntryRow.vue';
import HeaderPreview from '../../components/backoffice/HeaderPreview.vue';
import PreviewControls from '../../components/backoffice/PreviewControls.vue';
import VariantPicker from '../../components/backoffice/VariantPicker.vue';
import I18nInput from '../../components/backoffice/I18nInput.vue';
import AvSelect from '../../components/ds/AvSelect.vue';
import { useAdminStore } from '../../di/inject';
import { usePreviewAsset } from '../../composables/usePreviewAsset';
import { aasPickOptions } from '../../domain/headerModel';

const MAX_KPIS = 4;
const { t, locale } = useI18n();
const admin = useAdminStore();
const draft = computed(() => admin.draft.value!);
const header = computed(() => draft.value.header);
const preview = usePreviewAsset();
const options = computed(() => aasPickOptions(preview.submodels, locale.value));
const device = ref<'desktop' | 'mobile'>('desktop');
const variantOptions = computed(() => HEADER_VARIANTS.map((v) => ({ value: v, label: t(`backoffice.head.variant.${v}`), desc: t(`backoffice.head.variantDesc.${v}`) })));

/* Angaben im Kopf */
type SlotKey = 'line1' | 'line2' | 'title' | 'serial';
const SLOT_KEYS: SlotKey[] = ['line1', 'line2', 'title', 'serial'];
const MODES = ['auto', 'none', 'fixed', 'aas'] as const;
const modesFor = (k: SlotKey) => (k === 'title' ? MODES.filter((m) => m !== 'none') : MODES);
function setMode(k: SlotKey, mode: Slot['mode']) {
  const cur = header.value[k];
  if (cur.mode === mode) return;
  if (mode === 'fixed') header.value[k] = { mode, text: { en: '', de: '' } };
  else if (mode === 'aas') header.value[k] = { mode, submodel: '', property: '' };
  else header.value[k] = { mode };
}

/* Kennzahlen: Formular oben, Liste darunter */
const SOURCES = [...KPI_BUILTINS, 'aas'] as const;
const sourceOptions = computed(() => SOURCES.map((s) => ({ value: s, label: t(`backoffice.head.source.${s}`) })));
const emptyKpi = (): KpiDef => ({ label: { en: '', de: '' }, source: { type: 'aas', submodel: '', property: '' } });
const editIndex = ref<number | null>(null);
const form = ref<KpiDef>(emptyKpi());
function setSource(type: string) {
  form.value.source = type === 'aas' ? { type: 'aas', submodel: '', property: '' } : { type: type as (typeof KPI_BUILTINS)[number] };
}
const formValid = computed(() => form.value.source.type !== 'aas' || !!form.value.source.property.trim());
const blocked = computed(() => (editIndex.value === null && header.value.kpis.length >= MAX_KPIS ? t('backoffice.head.kpiFull', { n: MAX_KPIS }) : null));
function reset() {
  editIndex.value = null;
  form.value = emptyKpi();
}
function submit() {
  const k = JSON.parse(JSON.stringify(form.value)) as KpiDef;
  if (editIndex.value === null) header.value.kpis.push(k);
  else header.value.kpis.splice(editIndex.value, 1, k);
  reset();
}
function edit(i: number) {
  editIndex.value = i;
  form.value = JSON.parse(JSON.stringify(header.value.kpis[i]!)) as KpiDef;
}
function remove(i: number) {
  header.value.kpis.splice(i, 1);
  if (editIndex.value === i) reset();
  else if (editIndex.value !== null && editIndex.value > i) editIndex.value--;
}
function move(i: number, d: -1 | 1) {
  const list = header.value.kpis;
  const j = i + d;
  if (j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j]!, list[i]!];
  if (editIndex.value === i) editIndex.value = j;
  else if (editIndex.value === j) editIndex.value = i;
}
const kpiName = (k: KpiDef) => textIn(k.label, locale.value) || (k.source.type === 'aas' ? k.source.property : t(`standard.kpi.${k.source.type}`));
</script>

<template>
  <BoPageHead :title="t('backoffice.head.title')" :sub="t('backoffice.head.lead')" />

  <section class="bo-card" data-test="header-preview-card">
    <h2 class="bo-card__title">{{ t('backoffice.preview.title') }}</h2>
    <PreviewControls v-model:device="device" />
    <HeaderPreview :config="draft" :shell="preview.shell" :submodels="preview.submodels" :item-id="preview.itemId" :thumbnail-url="preview.thumbnailUrl" :device="device" />
  </section>

  <section class="bo-card" data-test="header-variant">
    <h2 class="bo-card__title">{{ t('backoffice.head.layout') }}</h2>
    <VariantPicker v-model="header.variant" group="header" :label="t('backoffice.head.layout')" :options="variantOptions" />
  </section>

  <section class="bo-card">
    <h2 class="bo-card__title">{{ t('backoffice.head.fields') }}</h2>
    <p class="bo-note">{{ t('backoffice.head.fieldsHint') }}</p>
    <div v-for="k in SLOT_KEYS" :key="k" class="slot" :data-test="`slot-${k}`">
      <div class="slot__head">
        <span class="slot__label">{{ t(`backoffice.head.slot.${k}`) }}</span>
        <div class="seg-group slot__modes" role="group" :aria-label="t(`backoffice.head.slot.${k}`)">
          <button
            v-for="m in modesFor(k)"
            :key="m"
            type="button"
            class="seg"
            :class="{ 'is-active': header[k].mode === m }"
            :aria-pressed="header[k].mode === m"
            @click="setMode(k, m)"
          >
            {{ t(`backoffice.head.mode.${m}`) }}
          </button>
        </div>
      </div>
      <span v-if="header[k].mode === 'auto'" class="bo-note">{{ t(`backoffice.head.auto.${k}`) }}</span>
      <I18nInput v-else-if="header[k].mode === 'fixed'" :id="`slot-${k}`" v-model="(header[k] as Extract<Slot, { mode: 'fixed' }>).text" />
      <AasRefPicker v-else-if="header[k].mode === 'aas'" :id="`slot-${k}`" v-model="header[k] as Extract<Slot, { mode: 'aas' }>" :options="options" />
    </div>

    <div class="slot">
      <span class="slot__label">{{ t('backoffice.head.serialLabel') }}</span>
      <I18nInput id="serial-label" v-model="header.serialLabel" :placeholder="t('standard.serial')" />
    </div>
  </section>

  <section class="bo-card" data-test="kpis">
    <h2 class="bo-card__title">{{ t('backoffice.head.kpis') }}</h2>
    <p class="bo-note">{{ t('backoffice.head.kpiHint') }}</p>

    <EntryForm :title="editIndex === null ? t('backoffice.head.kpiNew') : t('backoffice.head.kpiEdit')" :valid="formValid" :editing="editIndex !== null" :blocked="blocked" @submit="submit" @cancel="reset">
      <div class="bo-field">
        <label class="bo-field__label" for="kpi-src">{{ t('backoffice.head.kpiSource') }}</label>
        <AvSelect id="kpi-src" :model-value="form.source.type" :options="sourceOptions" data-test="kpi-source" @update:model-value="setSource($event)" />
      </div>
      <div class="bo-field">
        <span class="bo-field__label">{{ t('backoffice.head.kpiLabel') }}</span>
        <I18nInput id="kpi-label" v-model="form.label" :placeholder="form.source.type === 'aas' ? t('backoffice.head.labelFromAas') : t(`standard.kpi.${form.source.type}`)" />
      </div>
      <div v-if="form.source.type === 'aas'" class="bo-field">
        <span class="bo-field__label">{{ t('backoffice.head.kpiRef') }}</span>
        <AasRefPicker v-if="form.source.type === 'aas'" id="kpi-ref" v-model="form.source" :options="options" />
        <span v-if="!formValid" class="bo-field__hint">{{ t('backoffice.head.kpiRefMissing') }}</span>
      </div>
    </EntryForm>

    <p class="bo-list-head">{{ t('backoffice.head.kpiList', { n: header.kpis.length, max: MAX_KPIS }) }}</p>
    <ol v-if="header.kpis.length" class="bo-list">
      <EntryRow
        v-for="(k, i) in header.kpis"
        :key="`${i}-${k.source.type}`"
        :name="kpiName(k)"
        :active="editIndex === i"
        sortable
        :first="i === 0"
        :last="i === header.kpis.length - 1"
        data-test="kpi-row"
        @edit="edit(i)"
        @remove="remove(i)"
        @up="move(i, -1)"
        @down="move(i, 1)"
      >
        <span class="kpi__n">{{ i + 1 }}</span>
        <span class="kpi">
          <span class="kpi__name">{{ kpiName(k) }}</span>
          <span class="kpi__src">{{ t(`backoffice.head.source.${k.source.type}`) }}<template v-if="k.source.type === 'aas'"> · <span class="bo-id">{{ k.source.property }}</span></template></span>
        </span>
      </EntryRow>
    </ol>
    <p v-else class="bo-empty">{{ t('backoffice.head.noKpis') }}</p>
  </section>
</template>

<style scoped>
.slot {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-top: 16px;
  border-top: 1px solid #e3e4e7;
}
.slot__head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.slot__label {
  font-size: 15px;
  font-weight: 700;
}
.slot__modes .seg {
  height: 32px;
  padding: 0 12px;
  font-size: 13px;
}
.kpi__n {
  flex: none;
  width: 28px;
  height: 28px;
  border-radius: 999px;
  background: #efefef;
  font-size: 13px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.kpi {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.kpi__name {
  font-size: 14px;
  font-weight: 600;
}
.kpi__src {
  font-size: 12px;
  color: #5c5f6b;
}
</style>
