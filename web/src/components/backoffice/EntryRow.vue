<script setup lang="ts">
/** Eine Zeile der Liste unter einem EntryForm: Inhalt links, Aktionen rechts. */
import { useI18n } from 'vue-i18n';
import { mdiArrowDown, mdiArrowUp, mdiPencilOutline, mdiTrashCanOutline } from '@mdi/js';

// Fehlende Boolean-Props castet Vue zu false: „bearbeitbar“ braucht daher eine ausdrückliche Vorgabe
withDefaults(defineProps<{
  /** Name des Eintrags für die Beschriftung der Knöpfe */
  name: string;
  /** gerade im Formular */
  active?: boolean;
  /** Reihenfolge änderbar: Grenzen oben und unten */
  first?: boolean;
  last?: boolean;
  sortable?: boolean;
  editable?: boolean;
}>(), { editable: true });
const emit = defineEmits<{ edit: []; remove: []; up: []; down: [] }>();
const { t } = useI18n();
</script>

<template>
  <li class="er" :class="{ 'is-active': active }" data-test="entry-row">
    <div class="er__body"><slot /></div>
    <div class="er__actions">
      <template v-if="sortable">
        <button type="button" class="er__btn" :disabled="first" :aria-label="t('backoffice.form.up', { name })" :title="t('backoffice.form.up', { name })" @click="emit('up')"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiArrowUp" /></svg></button>
        <button type="button" class="er__btn" :disabled="last" :aria-label="t('backoffice.form.down', { name })" :title="t('backoffice.form.down', { name })" @click="emit('down')"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiArrowDown" /></svg></button>
      </template>
      <button v-if="editable" type="button" class="er__btn" :aria-label="t('backoffice.form.edit', { name })" :title="t('backoffice.form.edit', { name })" data-test="entry-edit" @click="emit('edit')"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiPencilOutline" /></svg></button>
      <button type="button" class="er__btn is-danger" :aria-label="t('backoffice.form.remove', { name })" :title="t('backoffice.form.remove', { name })" data-test="entry-remove" @click="emit('remove')"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiTrashCanOutline" /></svg></button>
    </div>
  </li>
</template>

<style scoped>
.er {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 8px 10px 12px;
  border-radius: 6px;
  border: 1px solid transparent;
}
.er + .er {
  border-top-color: #e3e4e7;
  border-top-left-radius: 0;
  border-top-right-radius: 0;
}
.er.is-active {
  border-color: #00a587;
  background: #f1faf8;
  border-radius: 6px;
}
.er__body {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 12px;
}
.er__actions {
  flex: none;
  display: flex;
  gap: 2px;
}
.er__btn {
  all: unset;
  cursor: pointer;
  width: 34px;
  height: 34px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
}
.er__btn:hover:not(:disabled) {
  background: #e3e4e7;
}
.er__btn:disabled {
  opacity: 0.3;
  cursor: default;
}
.er__btn:focus-visible {
  outline: 2px solid #1c5db3;
}
.er__btn svg {
  width: 19px;
  height: 19px;
  fill: #43454f;
}
.er__btn.is-danger:hover svg {
  fill: #c93c3c;
}
</style>
