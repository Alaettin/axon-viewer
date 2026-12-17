<script setup lang="ts">
/**
 * Backoffice „Kacheln“: je Spezialkachel die Variante, eine Vorschau mit der echten Kachel
 * (Test-Asset oder Beispiel) und die semanticIds, die sie auslösen.
 */
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { mdiClose } from '@mdi/js';
import { KNOWN_TILE_SEMANTICS, TILE_VARIANTS, type TileKind } from '@axon-viewer/shared';
import I18nInput from '../../components/backoffice/I18nInput.vue';
import BoPageHead from '../../components/backoffice/BoPageHead.vue';
import PreviewControls from '../../components/backoffice/PreviewControls.vue';
import TilePreview from '../../components/backoffice/TilePreview.vue';
import VariantPicker from '../../components/backoffice/VariantPicker.vue';
import AvButton from '../../components/ds/AvButton.vue';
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
function addCustom(k: TileKind) {
  const id = newIds.value[k].trim();
  if (!id || tiles.value[k].includes(id) || tiles.value[k].length >= 20) return;
  tiles.value[k].push(id);
  newIds.value[k] = '';
}
</script>

<template>
  <BoPageHead :eyebrow="t('backoffice.tiles.eyebrow')" :title="t('backoffice.tiles.title')" :sub="t('backoffice.tiles.lead')" />

  <section class="bo-card section-head" data-test="section-head">
    <h2 class="bo-card__title">{{ t('backoffice.tiles.sectionHead') }}</h2>
    <p class="note">{{ t('backoffice.tiles.sectionHeadHint') }}</p>
    <div class="slot">
      <span class="slot__label">{{ t('backoffice.tiles.sectionEyebrow') }}</span>
      <I18nInput id="section-eyebrow" v-model="draft.sectionHead.eyebrow" :placeholder="t('standard.glance')" />
    </div>
    <div class="slot">
      <span class="slot__label">{{ t('backoffice.tiles.sectionTitle') }}</span>
      <I18nInput id="section-title" v-model="draft.sectionHead.title" :placeholder="t('standard.glanceTitle')" />
    </div>
  </section>

  <section class="bo-card tiles-controls">
    <PreviewControls v-model:device="device" :preview="preview" />
  </section>

  <section v-for="k in KINDS" :key="k" class="bo-card tile-card" :data-test="`tiles-${k}`">
    <div class="tile-card__head">
      <span class="tile-card__icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="iconOf(k)" /></svg></span>
      <h2 class="bo-card__title">{{ t(`backoffice.content.tile.${k}`) }}</h2>
    </div>
    <VariantPicker v-model="draft.tileVariants[k]" :group="k" :label="t('backoffice.tiles.variantOf', { name: t(`backoffice.content.tile.${k}`) })" :options="variantOptions(k)" />
    <TilePreview :config="draft" :kind="k" :shell="preview.shell.value" :submodels="preview.submodels.value" :item-id="preview.itemId.value" :device="device" />

    <details class="ids">
      <summary>{{ t('backoffice.tiles.ids', { n: tiles[k].length }) }}</summary>
      <fieldset class="tile-set">
        <legend class="sr">{{ t('backoffice.tiles.idsOf', { name: t(`backoffice.content.tile.${k}`) }) }}</legend>
        <p class="note">{{ t('backoffice.content.tilesHint') }}</p>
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
    </details>
  </section>
</template>

<style scoped>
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
.slot__label {
  font-size: 15px;
  font-weight: 700;
}
.slot__hint {
  font-size: 13px;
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
.card-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.tiles-controls {
  position: sticky;
  top: 0;
  z-index: 2;
}
.tile-card {
  gap: 18px;
}
.tile-card__head {
  display: flex;
  align-items: center;
  gap: 12px;
}
.tile-card__icon {
  width: 40px;
  height: 40px;
  border-radius: 4px;
  background: #e5f6f2;
  display: flex;
  align-items: center;
  justify-content: center;
}
.tile-card__icon svg {
  width: 22px;
  height: 22px;
  fill: #00846d;
}
.ids {
  border-top: 1px solid #e3e4e7;
  padding-top: 4px;
}
.ids summary {
  cursor: pointer;
  padding: 12px 0 4px;
  font-size: 14px;
  font-weight: 700;
}
</style>
