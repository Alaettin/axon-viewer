<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { mdiArrowDown, mdiArrowUp, mdiClose } from '@mdi/js';
import { KNOWN_TILE_SEMANTICS, KPI_BUILTINS, type KpiDef, type Slot, type TileKind } from '@axon-viewer/shared';
import BoPageHead from '../../components/backoffice/BoPageHead.vue';
import AasRefPicker from '../../components/backoffice/AasRefPicker.vue';
import HeaderPreview from '../../components/backoffice/HeaderPreview.vue';
import I18nInput from '../../components/backoffice/I18nInput.vue';
import AvButton from '../../components/ds/AvButton.vue';
import AvSelect from '../../components/ds/AvSelect.vue';
import { useAdminStore } from '../../di/inject';
import { useTestAsset } from '../../composables/useTestAsset';
import { aasPickOptions } from '../../domain/headerModel';

const { t, locale } = useI18n();
const admin = useAdminStore();
const draft = computed(() => admin.draft.value!);
const header = computed(() => draft.value.header);
const tiles = computed(() => draft.value.tiles);
const asset = useTestAsset();
const options = computed(() => aasPickOptions(asset.submodels.value, locale.value));
const device = ref<'desktop' | 'mobile'>('desktop');
const previewHref = computed(() => (asset.testItemId.value ? `/${encodeURIComponent(asset.testItemId.value)}?entwurf=1` : null));

/* Kopfbereich */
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

/* Kennzahlen */
const SOURCES = [...KPI_BUILTINS, 'aas'] as const;
const sourceOptions = computed(() => SOURCES.map((s) => ({ value: s, label: t(`backoffice.content.source.${s}`) })));
function setSource(k: KpiDef, type: string) {
  k.source = type === 'aas' ? { type: 'aas', submodel: '', property: '' } : { type: type as (typeof KPI_BUILTINS)[number] };
}
function addKpi() {
  if (header.value.kpis.length >= 4) return;
  header.value.kpis.push({ label: { en: '', de: '' }, source: { type: 'aas', submodel: '', property: '' } });
}
function moveKpi(i: number, d: -1 | 1) {
  const list = header.value.kpis;
  const j = i + d;
  if (j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j]!, list[i]!];
}

/* Kacheln */
const KINDS: TileKind[] = ['nameplate', 'handover', 'technical', 'carbon'];
const known = (k: TileKind) => KNOWN_TILE_SEMANTICS[k] as readonly { id: string; label: string }[];
const custom = (k: TileKind) => tiles.value[k].filter((id) => !known(k).some((s) => s.id === id));
function toggle(k: TileKind, id: string, on: boolean) {
  const list = tiles.value[k];
  if (on && !list.includes(id)) list.push(id);
  if (!on) tiles.value[k] = list.filter((x) => x !== id);
}
const newIds = ref<Record<TileKind, string>>({ nameplate: '', handover: '', technical: '', carbon: '' });
function addCustom(k: TileKind) {
  const id = newIds.value[k].trim();
  if (!id || tiles.value[k].includes(id) || tiles.value[k].length >= 20) return;
  tiles.value[k].push(id);
  newIds.value[k] = '';
}
</script>

<template>
  <BoPageHead :eyebrow="t('backoffice.content.eyebrow')" :title="t('backoffice.content.title')" :sub="t('backoffice.content.lead')">
    <template #actions>
      <AvButton v-if="previewHref" variant="outline" :href="previewHref" target="_blank">{{ t('backoffice.previewDraft') }}</AvButton>
    </template>
  </BoPageHead>

  <section class="bo-card" data-test="header-preview-card">
    <div class="card-head">
      <h2 class="bo-card__title">{{ t('backoffice.content.preview') }}</h2>
      <div role="group" :aria-label="t('backoffice.branding.device')" class="seg-group preview-devices">
        <button type="button" class="seg" :class="{ 'is-active': device === 'desktop' }" :aria-pressed="device === 'desktop'" @click="device = 'desktop'">{{ t('backoffice.branding.desktop') }}</button>
        <button type="button" class="seg" :class="{ 'is-active': device === 'mobile' }" :aria-pressed="device === 'mobile'" @click="device = 'mobile'">{{ t('backoffice.branding.mobile') }}</button>
      </div>
    </div>
    <p class="note">{{ asset.loadedFor.value ? t('backoffice.content.previewLive', { id: asset.loadedFor.value }) : t('backoffice.content.previewHint') }}</p>
    <HeaderPreview :config="draft" :shell="asset.shell.value" :submodels="asset.submodels.value" :item-id="asset.loadedFor.value ?? ''" :device="device" />
  </section>

  <section class="bo-card">
    <div class="card-head">
      <h2 class="bo-card__title">{{ t('backoffice.content.header') }}</h2>
      <AvButton size="sm" variant="outline" :loading="asset.loading.value" data-test="load-test-asset" @click="asset.load()">
        {{ asset.loadedFor.value ? t('backoffice.content.reload') : t('backoffice.content.loadAsset') }}
      </AvButton>
    </div>
    <p class="note">
      <template v-if="asset.error.value === 'missing'">{{ t('backoffice.content.noTestItem') }}</template>
      <template v-else-if="asset.error.value">{{ t('backoffice.content.loadFailed', { detail: asset.error.value }) }}</template>
      <template v-else-if="asset.loadedFor.value">{{ t('backoffice.content.loaded', { id: asset.loadedFor.value, n: options.length }) }}</template>
      <template v-else>{{ t('backoffice.content.headerHint') }}</template>
    </p>

    <div v-for="k in SLOT_KEYS" :key="k" class="slot" :data-test="`slot-${k}`">
      <div class="slot__head">
        <span class="slot__label">{{ t(`backoffice.content.slot.${k}`) }}</span>
        <div class="seg-group slot__modes" role="group" :aria-label="t(`backoffice.content.slot.${k}`)">
          <button
            v-for="m in modesFor(k)"
            :key="m"
            type="button"
            class="seg"
            :class="{ 'is-active': header[k].mode === m }"
            :aria-pressed="header[k].mode === m"
            @click="setMode(k, m)"
          >
            {{ t(`backoffice.content.mode.${m}`) }}
          </button>
        </div>
      </div>
      <span v-if="header[k].mode === 'auto'" class="slot__hint">{{ t(`backoffice.content.auto.${k}`) }}</span>
      <I18nInput v-else-if="header[k].mode === 'fixed'" :id="`slot-${k}`" v-model="(header[k] as Extract<Slot, { mode: 'fixed' }>).text" />
      <AasRefPicker v-else-if="header[k].mode === 'aas'" :id="`slot-${k}`" v-model="header[k] as Extract<Slot, { mode: 'aas' }>" :options="options" />
    </div>

    <div class="slot">
      <span class="slot__label">{{ t('backoffice.content.serialLabel') }}</span>
      <I18nInput id="serial-label" v-model="header.serialLabel" :placeholder="t('standard.serial')" />
    </div>
  </section>

  <section class="bo-card">
    <div class="card-head">
      <h2 class="bo-card__title">{{ t('backoffice.content.kpis') }}</h2>
      <AvButton size="sm" variant="outline" :disabled="header.kpis.length >= 4" data-test="add-kpi" @click="addKpi">{{ t('backoffice.content.addKpi') }}</AvButton>
    </div>
    <p class="note">{{ t('backoffice.content.kpiHint') }}</p>
    <div v-for="(k, i) in header.kpis" :key="i" class="kpi-row" data-test="kpi-row">
      <div class="kpi-row__head">
        <span class="kpi-row__n">{{ i + 1 }}</span>
        <AvSelect :id="`kpi-src-${i}`" :model-value="k.source.type" :options="sourceOptions" @update:model-value="setSource(k, $event)" />
        <button type="button" class="icon-btn" :disabled="i === 0" :aria-label="t('backoffice.content.up')" @click="moveKpi(i, -1)"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiArrowUp" /></svg></button>
        <button type="button" class="icon-btn" :disabled="i === header.kpis.length - 1" :aria-label="t('backoffice.content.down')" @click="moveKpi(i, 1)"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiArrowDown" /></svg></button>
        <button type="button" class="icon-btn is-danger" :aria-label="t('backoffice.content.removeKpi')" @click="header.kpis.splice(i, 1)"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiClose" /></svg></button>
      </div>
      <span class="field-label">{{ t('backoffice.content.kpiLabel') }}</span>
      <I18nInput :id="`kpi-label-${i}`" v-model="k.label" :placeholder="k.source.type === 'aas' ? t('backoffice.content.labelFromAas') : t(`standard.kpi.${k.source.type}`)" />
      <AasRefPicker v-if="k.source.type === 'aas'" :id="`kpi-${i}`" v-model="k.source as { submodel: string; property: string }" :options="options" />
    </div>
    <p v-if="!header.kpis.length" class="note">{{ t('backoffice.content.noKpis') }}</p>
  </section>

  <section class="bo-card">
    <h2 class="bo-card__title">{{ t('backoffice.content.tiles') }}</h2>
    <p class="note">{{ t('backoffice.content.tilesHint') }}</p>
    <fieldset v-for="k in KINDS" :key="k" class="tile-set" :data-test="`tiles-${k}`">
      <legend class="slot__label">{{ t(`backoffice.content.tile.${k}`) }}</legend>
      <label v-for="s in known(k)" :key="s.id" class="check">
        <input type="checkbox" :checked="tiles[k].includes(s.id)" @change="toggle(k, s.id, ($event.target as HTMLInputElement).checked)" />
        <span class="check__text">
          <span>{{ s.label }}</span>
          <span class="mono check__id">{{ s.id }}</span>
        </span>
      </label>
      <div v-for="id in custom(k)" :key="id" class="check is-custom">
        <span class="mono check__id">{{ id }}</span>
        <button type="button" class="icon-btn is-danger" :aria-label="t('backoffice.content.removeId', { id })" @click="toggle(k, id, false)"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiClose" /></svg></button>
      </div>
      <form class="add-id" @submit.prevent="addCustom(k)">
        <input v-model="newIds[k]" class="av-input mono" maxlength="500" :placeholder="t('backoffice.content.customId')" :aria-label="t('backoffice.content.customId')" />
        <AvButton type="submit" size="sm" variant="outline" :disabled="!newIds[k].trim()">{{ t('backoffice.content.add') }}</AvButton>
      </form>
      <span v-if="!tiles[k].length" class="slot__hint">{{ t('backoffice.content.tileOff') }}</span>
    </fieldset>
  </section>
</template>

<style scoped>
.card-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.preview-devices .seg {
  height: 32px;
  padding: 0 12px;
  font-size: 13px;
}
.note {
  margin: 0;
  font-size: 13px;
  color: #43454f;
}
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
.slot__hint {
  font-size: 13px;
  color: #43454f;
}
.kpi-row {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 14px;
  background: #f6f7f8;
}
.kpi-row__head {
  display: flex;
  align-items: center;
  gap: 8px;
}
.kpi-row__head .av-select {
  flex: 1 1 auto;
}
.kpi-row__n {
  font-weight: 700;
  width: 20px;
}
.field-label {
  font-size: 12px;
  font-weight: 600;
  color: #43454f;
}
.icon-btn {
  all: unset;
  cursor: pointer;
  width: 36px;
  height: 36px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
}
.icon-btn:hover:not(:disabled) {
  background: #e3e4e7;
}
.icon-btn:disabled {
  opacity: 0.35;
  cursor: default;
}
.icon-btn:focus-visible {
  outline: 2px solid #1c5db3;
}
.icon-btn svg {
  width: 20px;
  height: 20px;
  fill: #43454f;
}
.icon-btn.is-danger:hover svg {
  fill: #c93c3c;
}
.tile-set {
  border: none;
  border-top: 1px solid #e3e4e7;
  margin: 0;
  padding: 16px 0 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.tile-set legend {
  padding: 16px 0 8px;
  float: left;
  width: 100%;
}
.check {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  cursor: pointer;
}
.check input {
  margin-top: 3px;
  width: 18px;
  height: 18px;
  accent-color: #00a587;
}
.check__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 14px;
}
.check__id {
  font-size: 12px;
  color: #43454f;
  overflow-wrap: anywhere;
}
.check.is-custom {
  align-items: center;
  justify-content: space-between;
  cursor: default;
}
.add-id {
  display: flex;
  gap: 8px;
  align-items: center;
}
.add-id .av-input {
  padding: 8px 10px;
  font-size: 13px;
}
</style>
