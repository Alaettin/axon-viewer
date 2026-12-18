<script setup lang="ts">
/**
 * Backoffice „Symbole“: Symbol je Teilmodell über seine semanticId, dazu die Vorgabe für alles ohne Zuordnung.
 * Neue Zuordnungen entstehen im Formular oben und erscheinen erst vollständig in der Liste.
 */
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { KNOWN_TILE_SEMANTICS, PCN_SEMANTIC_ID, type IconName, type TileKind } from '@axon-viewer/shared';
import BoPageHead from '../../components/backoffice/BoPageHead.vue';
import EntryForm from '../../components/backoffice/EntryForm.vue';
import EntryRow from '../../components/backoffice/EntryRow.vue';
import IconGrid from '../../components/backoffice/IconGrid.vue';
import AvButton from '../../components/ds/AvButton.vue';
import AvInput from '../../components/ds/AvInput.vue';
import { useAdminStore } from '../../di/inject';
import { usePreviewAsset } from '../../composables/usePreviewAsset';
import { ICON_PATHS } from '../../domain/iconLibrary';
import { semanticIdOf } from '../../domain/aasHelpers';

const MAX = 100;
const { t } = useI18n();
const admin = useAdminStore();
const icons = computed(() => admin.draft.value!.icons);
const example = usePreviewAsset();
const defaultOpen = ref(false);

/* Bekannte Namen für semanticIds: Vorlagen und Teilmodelle des Beispielprodukts */
const names = computed(() => {
  const m = new Map<string, string>();
  for (const k of Object.keys(KNOWN_TILE_SEMANTICS) as TileKind[]) for (const s of KNOWN_TILE_SEMANTICS[k]) m.set(s.id, s.label);
  m.set(PCN_SEMANTIC_ID, t('backoffice.icons.pcn'));
  for (const sm of example.submodels) {
    const id = semanticIdOf(sm);
    if (id && !m.has(id)) m.set(id, sm.idShort ?? id);
  }
  return m;
});
const nameOf = (id: string) => names.value.get(id.trim());
const suggestions = computed(() => [...names.value.entries()].filter(([id]) => !icons.value.bySemanticId.some((e) => e.semanticId === id)));

/* Formular: neu oder Bearbeiten eines Eintrags */
const editIndex = ref<number | null>(null);
const form = ref<{ semanticId: string; icon: IconName }>({ semanticId: '', icon: icons.value.default });
const formId = computed(() => form.value.semanticId.trim());
const duplicate = computed(() => !!formId.value && icons.value.bySemanticId.some((e, i) => i !== editIndex.value && e.semanticId.trim() === formId.value));
const valid = computed(() => !!formId.value && !duplicate.value);
const blocked = computed(() => (editIndex.value === null && icons.value.bySemanticId.length >= MAX ? t('backoffice.icons.full', { n: MAX }) : null));

function reset() {
  editIndex.value = null;
  form.value = { semanticId: '', icon: icons.value.default };
}
function submit() {
  const entry = { semanticId: formId.value, icon: form.value.icon };
  if (editIndex.value === null) icons.value.bySemanticId.push(entry);
  else icons.value.bySemanticId.splice(editIndex.value, 1, entry);
  reset();
}
function edit(i: number) {
  const e = icons.value.bySemanticId[i]!;
  editIndex.value = i;
  form.value = { semanticId: e.semanticId, icon: e.icon };
}
function remove(i: number) {
  icons.value.bySemanticId.splice(i, 1);
  if (editIndex.value === i) reset();
  else if (editIndex.value !== null && editIndex.value > i) editIndex.value--;
}
const rowName = (id: string) => nameOf(id) ?? id;
</script>

<template>
  <BoPageHead :title="t('backoffice.icons.title')" :sub="t('backoffice.icons.lead')" />

  <section class="bo-card" data-test="icon-default">
    <h2 class="bo-card__title">{{ t('backoffice.icons.default') }}</h2>
    <p class="bo-note">{{ t('backoffice.icons.defaultHint') }}</p>
    <div class="row">
      <span class="sym"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICON_PATHS[icons.default]" /></svg></span>
      <span class="row__name">{{ t(`backoffice.icons.name.${icons.default}`) }}</span>
      <AvButton size="sm" variant="outline" :aria-expanded="defaultOpen" data-test="icon-default-pick" @click="defaultOpen = !defaultOpen">{{ defaultOpen ? t('backoffice.icons.done') : t('backoffice.icons.change') }}</AvButton>
    </div>
    <IconGrid v-if="defaultOpen" v-model="icons.default" @picked="defaultOpen = false" />
  </section>

  <section class="bo-card" data-test="icon-map">
    <h2 class="bo-card__title">{{ t('backoffice.icons.map') }}</h2>

    <EntryForm :title="editIndex === null ? t('backoffice.icons.formNew') : t('backoffice.icons.formEdit')" :valid="valid" :editing="editIndex !== null" :blocked="blocked" @submit="submit" @cancel="reset">
      <datalist id="icon-semantic-ids">
        <option v-for="[id, label] in suggestions" :key="id" :value="id">{{ label }}</option>
      </datalist>
      <label class="bo-field">
        <span class="bo-field__label">{{ t('backoffice.icons.semanticId') }}</span>
        <AvInput v-model="form.semanticId" class="mono" list="icon-semantic-ids" maxlength="500" :invalid="duplicate" :placeholder="t('backoffice.icons.semanticIdHint')" data-test="icon-form-id" />
        <span v-if="duplicate" class="bo-field__error" data-test="icon-form-error">{{ t('backoffice.icons.duplicate') }}</span>
        <span v-else-if="nameOf(form.semanticId)" class="bo-field__hint">{{ nameOf(form.semanticId) }}</span>
      </label>
      <div class="bo-field">
        <span class="bo-field__label">{{ t('backoffice.icons.symbol') }}: {{ t(`backoffice.icons.name.${form.icon}`) }}</span>
        <IconGrid v-model="form.icon" />
      </div>
    </EntryForm>

    <p class="bo-list-head">{{ t('backoffice.icons.listTitle', { n: icons.bySemanticId.length }) }}</p>
    <ul v-if="icons.bySemanticId.length" class="bo-list">
      <EntryRow
        v-for="(e, i) in icons.bySemanticId"
        :key="`${i}-${e.semanticId}`"
        :name="rowName(e.semanticId)"
        :active="editIndex === i"
        data-test="icon-row"
        @edit="edit(i)"
        @remove="remove(i)"
      >
        <span class="sym is-small"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICON_PATHS[e.icon]" /></svg></span>
        <span class="entry">
          <span class="entry__name">{{ nameOf(e.semanticId) ?? t('backoffice.icons.unknown') }}</span>
          <span class="bo-id">{{ e.semanticId }}</span>
        </span>
      </EntryRow>
    </ul>
    <p v-else class="bo-empty">{{ t('backoffice.icons.empty') }}</p>
  </section>
</template>

<style scoped>
.row {
  display: flex;
  align-items: center;
  gap: 12px;
}
.row__name {
  flex: 1;
  font-weight: 600;
}
.sym {
  flex: none;
  width: 44px;
  height: 44px;
  border-radius: 6px;
  background: #e5f6f2;
  display: flex;
  align-items: center;
  justify-content: center;
}
.sym svg {
  width: 24px;
  height: 24px;
  fill: #00846d;
}
.sym.is-small {
  width: 36px;
  height: 36px;
}
.sym.is-small svg {
  width: 20px;
  height: 20px;
}
.entry {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.entry__name {
  font-size: 14px;
  font-weight: 600;
}
</style>
