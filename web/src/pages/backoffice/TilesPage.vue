<script setup lang="ts">
/**
 * Backoffice „Kacheln“: ein Reiter je Spezialkachel, darunter zuerst die Vorschau mit der echten Kachel
 * am Beispielprodukt, dann die Gestaltung und die semanticIds, die sie auslösen.
 */
import { computed, nextTick, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { KNOWN_TILE_SEMANTICS, TILE_VARIANTS, type TileKind } from '@axon-viewer/shared';
import I18nInput from '../../components/backoffice/I18nInput.vue';
import EntryRow from '../../components/backoffice/EntryRow.vue';
import BoPageHead from '../../components/backoffice/BoPageHead.vue';
import PreviewControls from '../../components/backoffice/PreviewControls.vue';
import TilePreview from '../../components/backoffice/TilePreview.vue';
import VariantPicker from '../../components/backoffice/VariantPicker.vue';
import AvButton from '../../components/ds/AvButton.vue';
import AvInput from '../../components/ds/AvInput.vue';
import { useAdminStore } from '../../di/inject';
import { usePreviewAsset } from '../../composables/usePreviewAsset';
import { iconFor } from '../../domain/iconLibrary';

const { t } = useI18n();
const admin = useAdminStore();
const draft = computed(() => admin.draft.value!);
const tiles = computed(() => draft.value.tiles);
const preview = usePreviewAsset();
const device = ref<'desktop' | 'mobile'>('desktop');

const KINDS: TileKind[] = ['nameplate', 'technical', 'handover', 'carbon'];
/* Ein Reiter je Kachel: nur die gewählte steht auf der Seite */
const kind = ref<TileKind>('nameplate');
function onTabKey(e: KeyboardEvent) {
  const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
  if (!d) return;
  e.preventDefault();
  kind.value = KINDS[(KINDS.indexOf(kind.value) + d + KINDS.length) % KINDS.length]!;
  void nextTick(() => document.getElementById(`tiles-tab-${kind.value}`)?.focus());
}
const variantOptions = (k: TileKind) => (TILE_VARIANTS[k] as readonly string[]).map((v) => ({ value: v, label: t(`backoffice.tiles.variant.${v}`), desc: t(`backoffice.tiles.variantDesc.${k}.${v}`) }));
const iconOf = (k: TileKind) => iconFor(KNOWN_TILE_SEMANTICS[k][0].id, draft.value.icons);

/* semanticIds */
const known = (k: TileKind) => KNOWN_TILE_SEMANTICS[k] as readonly { id: string; label: string }[];
const custom = (k: TileKind) => tiles.value[k].filter((id) => !known(k).some((s) => s.id === id));
function toggle(k: TileKind, id: string, on: boolean) {
  const list = tiles.value[k];
  if (on && !list.includes(id)) list.push(id);
  if (!on) tiles.value[k] = list.filter((x) => x !== id);
}
const newIds = ref<Record<TileKind, string>>({ nameplate: '', handover: '', technical: '', carbon: '' });
const MAX_IDS = 20;
const idError = (k: TileKind) => {
  const id = newIds.value[k].trim();
  if (!id) return null;
  if (tiles.value[k].includes(id) || known(k).some((s) => s.id === id)) return t('backoffice.tiles.idTaken');
  if (tiles.value[k].length >= MAX_IDS) return t('backoffice.tiles.idFull', { n: MAX_IDS });
  return null;
};
function addCustom(k: TileKind) {
  const id = newIds.value[k].trim();
  if (!id || idError(k)) return;
  tiles.value[k].push(id);
  newIds.value[k] = '';
}
</script>

<template>
  <BoPageHead :title="t('backoffice.tiles.title')" />

  <div class="tabs" role="tablist" :aria-label="t('backoffice.tiles.tabs')" @keydown="onTabKey">
    <button
      v-for="k in KINDS"
      :id="`tiles-tab-${k}`"
      :key="k"
      type="button"
      role="tab"
      class="tab"
      :class="{ 'is-active': kind === k }"
      :aria-selected="kind === k"
      :aria-controls="`tiles-panel-${k}`"
      :tabindex="kind === k ? 0 : -1"
      :data-test="`tiles-tab-${k}`"
      @click="kind = k"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="iconOf(k)" /></svg>
      {{ t(`backoffice.tiles.kind.${k}`) }}
    </button>
  </div>

  <div :id="`tiles-panel-${kind}`" :key="kind" class="panel" role="tabpanel" :aria-labelledby="`tiles-tab-${kind}`" :data-test="`tiles-${kind}`">
    <section class="bo-card" data-test="tile-preview-card">
      <h2 class="bo-card__title">{{ t('backoffice.preview.title') }}</h2>
      <PreviewControls v-model:device="device" />
      <TilePreview :config="draft" :kind="kind" :shell="preview.shell" :submodels="preview.submodels" :item-id="preview.itemId" :device="device" />
    </section>

    <section class="bo-card">
      <h2 class="bo-card__title">{{ t('backoffice.tiles.variantOf', { name: t(`backoffice.tiles.kind.${kind}`) }) }}</h2>
      <VariantPicker v-model="draft.tileVariants[kind]" :group="kind" :label="t('backoffice.tiles.variantOf', { name: t(`backoffice.tiles.kind.${kind}`) })" :options="variantOptions(kind)" />
    </section>

    <section class="bo-card">
      <h2 class="bo-card__title">{{ t('backoffice.tiles.ids', { n: tiles[kind].length }) }}</h2>
      <fieldset class="tile-set">
        <legend class="sr">{{ t('backoffice.tiles.idsOf', { name: t(`backoffice.tiles.kind.${kind}`) }) }}</legend>
        <p class="bo-note">{{ t('backoffice.tiles.idsHint') }}</p>
        <form class="add-id" @submit.prevent="addCustom(kind)">
          <label class="bo-field add-id__field">
            <span class="bo-field__label">{{ t('backoffice.tiles.customId') }}</span>
            <AvInput v-model="newIds[kind]" class="mono" maxlength="500" :invalid="!!idError(kind)" :placeholder="t('backoffice.tiles.customIdHint')" :data-test="`tile-id-${kind}`" />
            <span v-if="idError(kind)" class="bo-field__error">{{ idError(kind) }}</span>
          </label>
          <AvButton type="submit" size="sm" :disabled="!newIds[kind].trim() || !!idError(kind)">{{ t('backoffice.form.add') }}</AvButton>
        </form>
        <label v-for="s in known(kind)" :key="s.id" class="check">
          <input type="checkbox" :checked="tiles[kind].includes(s.id)" @change="toggle(kind, s.id, ($event.target as HTMLInputElement).checked)" />
          <span class="check__text">
            <span>{{ s.label }}</span>
            <span class="bo-id">{{ s.id }}</span>
          </span>
        </label>
        <ul v-if="custom(kind).length" class="bo-list">
          <EntryRow v-for="id in custom(kind)" :key="id" :name="id" :editable="false" @remove="toggle(kind, id, false)">
            <span class="bo-id">{{ id }}</span>
          </EntryRow>
        </ul>
        <span v-if="!tiles[kind].length" class="bo-field__error">{{ t('backoffice.tiles.tileOff') }}</span>
      </fieldset>
    </section>
  </div>

  <section class="bo-card section-head" data-test="section-head">
    <h2 class="bo-card__title">{{ t('backoffice.tiles.sectionHead') }}</h2>
    <p class="bo-note">{{ t('backoffice.tiles.sectionHeadHint') }}</p>
    <div class="slot">
      <span class="slot__label">{{ t('backoffice.tiles.sectionEyebrow') }}</span>
      <I18nInput id="section-eyebrow" v-model="draft.sectionHead.eyebrow" :placeholder="t('standard.glance')" />
    </div>
    <div class="slot">
      <span class="slot__label">{{ t('backoffice.tiles.sectionTitle') }}</span>
      <I18nInput id="section-title" v-model="draft.sectionHead.title" :placeholder="t('standard.glanceTitle')" />
    </div>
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
.slot__label {
  font-size: 15px;
  font-weight: 700;
}
.tile-set {
  border: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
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
.add-id {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  padding: 14px;
  border-radius: 8px;
  background: #f6f7f8;
  border: 1px solid #e3e4e7;
}
.add-id__field {
  flex: 1;
}
.add-id .av-input {
  padding: 8px 10px;
  font-size: 13px;
}
.add-id :deep(.av-btn) {
  margin-top: 25px;
}
.tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  padding: 4px;
  background: #e3e4e7;
  border-radius: 8px;
}
.tab {
  all: unset;
  box-sizing: border-box;
  cursor: pointer;
  flex: 1 1 160px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 44px;
  padding: 0 14px;
  border-radius: 6px;
  font-size: 14px;
  font-weight: 600;
  color: #43454f;
}
.tab svg {
  flex: none;
  width: 20px;
  height: 20px;
  fill: currentColor;
}
.tab:hover {
  color: #1b1d26;
}
.tab.is-active {
  background: #ffffff;
  color: #1b1d26;
  box-shadow: 0 1px 3px rgba(27, 29, 38, 0.16);
}
.tab.is-active svg {
  fill: #00846d;
}
.tab:focus-visible {
  outline: 2px solid #1c5db3;
  outline-offset: 2px;
}
.panel {
  display: flex;
  flex-direction: column;
  gap: 24px;
}
</style>
