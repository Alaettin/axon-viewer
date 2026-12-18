<script setup lang="ts">
/**
 * Backoffice „Kacheln“: je Spezialkachel die Gestaltung, eine Vorschau mit der echten Kachel
 * am Beispielprodukt und die semanticIds, die sie auslösen.
 */
import { computed, ref } from 'vue';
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
  <BoPageHead :title="t('backoffice.tiles.title')" :sub="t('backoffice.tiles.lead')" />

  <section class="bo-card tiles-controls">
    <PreviewControls v-model:device="device" />
  </section>

  <section v-for="k in KINDS" :key="k" class="bo-card tile-card" :data-test="`tiles-${k}`">
    <div class="tile-card__head">
      <span class="tile-card__icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="iconOf(k)" /></svg></span>
      <h2 class="bo-card__title">{{ t(`backoffice.tiles.kind.${k}`) }}</h2>
    </div>
    <VariantPicker v-model="draft.tileVariants[k]" :group="k" :label="t('backoffice.tiles.variantOf', { name: t(`backoffice.tiles.kind.${k}`) })" :options="variantOptions(k)" />
    <TilePreview :config="draft" :kind="k" :shell="preview.shell" :submodels="preview.submodels" :item-id="preview.itemId" :device="device" />

    <details class="ids">
      <summary>{{ t('backoffice.tiles.ids', { n: tiles[k].length }) }}</summary>
      <fieldset class="tile-set">
        <legend class="sr">{{ t('backoffice.tiles.idsOf', { name: t(`backoffice.tiles.kind.${k}`) }) }}</legend>
        <p class="bo-note">{{ t('backoffice.tiles.idsHint') }}</p>
        <form class="add-id" @submit.prevent="addCustom(k)">
          <label class="bo-field add-id__field">
            <span class="bo-field__label">{{ t('backoffice.tiles.customId') }}</span>
            <AvInput v-model="newIds[k]" class="mono" maxlength="500" :invalid="!!idError(k)" :placeholder="t('backoffice.tiles.customIdHint')" :data-test="`tile-id-${k}`" />
            <span v-if="idError(k)" class="bo-field__error">{{ idError(k) }}</span>
          </label>
          <AvButton type="submit" size="sm" :disabled="!newIds[k].trim() || !!idError(k)">{{ t('backoffice.form.add') }}</AvButton>
        </form>
        <label v-for="s in known(k)" :key="s.id" class="check">
          <input type="checkbox" :checked="tiles[k].includes(s.id)" @change="toggle(k, s.id, ($event.target as HTMLInputElement).checked)" />
          <span class="check__text">
            <span>{{ s.label }}</span>
            <span class="bo-id">{{ s.id }}</span>
          </span>
        </label>
        <ul v-if="custom(k).length" class="bo-list">
          <EntryRow v-for="id in custom(k)" :key="id" :name="id" :editable="false" @remove="toggle(k, id, false)">
            <span class="bo-id">{{ id }}</span>
          </EntryRow>
        </ul>
        <span v-if="!tiles[k].length" class="bo-field__error">{{ t('backoffice.tiles.tileOff') }}</span>
      </fieldset>
    </details>
  </section>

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
.slot__hint {
  font-size: 13px;
  color: #43454f;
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
