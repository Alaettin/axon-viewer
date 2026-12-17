<script setup lang="ts">
/**
 * Backoffice „Symbole“: Symbol je Teilmodell über seine semanticId, dazu die Vorgabe für alles ohne Zuordnung.
 * Auswahl aus der kuratierten Bibliothek; semanticIds frei oder aus dem Test-Asset.
 */
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { mdiClose } from '@mdi/js';
import { KNOWN_TILE_SEMANTICS, PCN_SEMANTIC_ID, type TileKind } from '@axon-viewer/shared';
import BoPageHead from '../../components/backoffice/BoPageHead.vue';
import IconGrid from '../../components/backoffice/IconGrid.vue';
import AvButton from '../../components/ds/AvButton.vue';
import { useAdminStore } from '../../di/inject';
import { useTestAsset } from '../../composables/useTestAsset';
import { ICON_PATHS } from '../../domain/iconLibrary';
import { semanticIdOf } from '../../domain/aasHelpers';

const MAX = 100;
const { t } = useI18n();
const admin = useAdminStore();
const icons = computed(() => admin.draft.value!.icons);
const asset = useTestAsset();
/** offenes Auswahlraster: 'default' oder Zeilennummer */
const editing = ref<'default' | number | null>(null);
const toggleEdit = (k: 'default' | number) => (editing.value = editing.value === k ? null : k);

/* Bekannte Namen für semanticIds: Vorlagen und Teilmodelle des Test-Assets */
const names = computed(() => {
  const m = new Map<string, string>();
  for (const k of Object.keys(KNOWN_TILE_SEMANTICS) as TileKind[]) for (const s of KNOWN_TILE_SEMANTICS[k]) m.set(s.id, s.label);
  m.set(PCN_SEMANTIC_ID, t('backoffice.icons.pcn'));
  for (const sm of asset.submodels.value) {
    const id = semanticIdOf(sm);
    if (id && !m.has(id)) m.set(id, sm.idShort ?? id);
  }
  return m;
});
const nameOf = (id: string) => names.value.get(id.trim());
const suggestions = computed(() => [...names.value.entries()].filter(([id]) => !icons.value.bySemanticId.some((e) => e.semanticId === id)));

function add() {
  if (icons.value.bySemanticId.length >= MAX) return;
  icons.value.bySemanticId.push({ semanticId: '', icon: icons.value.default });
  editing.value = icons.value.bySemanticId.length - 1;
}
function remove(i: number) {
  icons.value.bySemanticId.splice(i, 1);
  editing.value = null;
}
const duplicate = (i: number) => {
  const id = icons.value.bySemanticId[i]!.semanticId.trim();
  return !!id && icons.value.bySemanticId.findIndex((e) => e.semanticId.trim() === id) !== i;
};
</script>

<template>
  <BoPageHead :eyebrow="t('backoffice.icons.eyebrow')" :title="t('backoffice.icons.title')" :sub="t('backoffice.icons.lead')" />

  <section class="bo-card" data-test="icon-default">
    <h2 class="bo-card__title">{{ t('backoffice.icons.default') }}</h2>
    <p class="note">{{ t('backoffice.icons.defaultHint') }}</p>
    <div class="row">
      <button type="button" class="pick" :aria-expanded="editing === 'default'" :aria-label="t('backoffice.icons.change')" data-test="icon-default-pick" @click="toggleEdit('default')">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICON_PATHS[icons.default]" /></svg>
      </button>
      <span class="row__name">{{ t(`backoffice.icons.name.${icons.default}`) }}</span>
      <AvButton size="sm" variant="outline" @click="toggleEdit('default')">{{ editing === 'default' ? t('backoffice.icons.done') : t('backoffice.icons.change') }}</AvButton>
    </div>
    <IconGrid v-if="editing === 'default'" v-model="icons.default" @picked="editing = null" />
  </section>

  <section class="bo-card" data-test="icon-map">
    <div class="card-head">
      <h2 class="bo-card__title">{{ t('backoffice.icons.map') }}</h2>
      <div class="card-head__actions">
        <AvButton size="sm" variant="outline" :loading="asset.loading.value" @click="asset.load()">{{ asset.loadedFor.value ? t('backoffice.content.reload') : t('backoffice.content.loadAsset') }}</AvButton>
        <AvButton size="sm" :disabled="icons.bySemanticId.length >= MAX" data-test="icon-add" @click="add">{{ t('backoffice.icons.add') }}</AvButton>
      </div>
    </div>
    <p class="note">{{ asset.loadedFor.value ? t('backoffice.icons.mapHintLoaded', { id: asset.loadedFor.value }) : t('backoffice.icons.mapHint') }}</p>

    <datalist id="icon-semantic-ids">
      <option v-for="[id, label] in suggestions" :key="id" :value="id">{{ label }}</option>
    </datalist>

    <div v-for="(e, i) in icons.bySemanticId" :key="i" class="entry" data-test="icon-row">
      <div class="row">
        <button type="button" class="pick" :aria-expanded="editing === i" :aria-label="t('backoffice.icons.changeFor', { id: e.semanticId || '…' })" @click="toggleEdit(i)">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICON_PATHS[e.icon]" /></svg>
        </button>
        <div class="row__field">
          <input v-model.trim="e.semanticId" class="av-input mono" list="icon-semantic-ids" maxlength="500" :placeholder="t('backoffice.icons.semanticId')" :aria-label="t('backoffice.icons.semanticId')" />
          <span v-if="duplicate(i)" class="row__warn">{{ t('backoffice.icons.duplicate') }}</span>
          <span v-else-if="nameOf(e.semanticId)" class="row__hint">{{ nameOf(e.semanticId) }}</span>
        </div>
        <button type="button" class="icon-btn is-danger" :aria-label="t('backoffice.icons.remove', { id: e.semanticId || '…' })" @click="remove(i)">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiClose" /></svg>
        </button>
      </div>
      <IconGrid v-if="editing === i" v-model="e.icon" @picked="editing = null" />
    </div>
    <p v-if="!icons.bySemanticId.length" class="note">{{ t('backoffice.icons.empty') }}</p>
  </section>
</template>

<style scoped>
.note {
  margin: 0;
  font-size: 13px;
  color: #43454f;
}
.card-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.card-head__actions {
  display: flex;
  gap: 8px;
}
.entry {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-top: 12px;
  border-top: 1px solid #e3e4e7;
}
.row {
  display: flex;
  align-items: center;
  gap: 12px;
}
.row__name {
  flex: 1;
  font-weight: 600;
}
.row__field {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.row__field .av-input {
  padding: 8px 10px;
  font-size: 13px;
}
.row__hint {
  font-size: 12px;
  color: #43454f;
}
.row__warn {
  font-size: 12px;
  color: #c93c3c;
}
.pick {
  all: unset;
  cursor: pointer;
  flex: none;
  width: 48px;
  height: 48px;
  border-radius: 4px;
  background: #e5f6f2;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid transparent;
}
.pick:hover,
.pick[aria-expanded='true'] {
  border-color: #00a587;
}
.pick:focus-visible {
  outline: 2px solid #1c5db3;
  outline-offset: 2px;
}
.pick svg {
  width: 26px;
  height: 26px;
  fill: #00846d;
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
.icon-btn:hover {
  background: #e3e4e7;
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
</style>
