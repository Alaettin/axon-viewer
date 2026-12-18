<script setup lang="ts">
/** Auswahl aus der Symbolbibliothek: Suche nach Namen, Raster mit allen Symbolen. */
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { mdiMagnify } from '@mdi/js';
import { ICON_NAMES, type IconName } from '@axon-viewer/shared';
import { ICON_PATHS } from '../../domain/iconLibrary';

const model = defineModel<IconName>({ required: true });
const emit = defineEmits<{ picked: [IconName] }>();
const { t } = useI18n();
const query = ref('');
const label = (n: IconName) => t(`backoffice.icons.name.${n}`);
const shown = computed(() => {
  const q = query.value.trim().toLowerCase();
  return ICON_NAMES.filter((n) => !q || n.includes(q) || label(n).toLowerCase().includes(q));
});
function pick(n: IconName) {
  model.value = n;
  emit('picked', n);
}
</script>

<template>
  <div class="ig">
    <label class="ig__search">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiMagnify" /></svg>
      <input v-model="query" type="search" :placeholder="t('backoffice.icons.search')" :aria-label="t('backoffice.icons.search')" data-test="icon-search" />
    </label>
    <div class="ig__grid" role="listbox" :aria-label="t('backoffice.icons.library')">
      <button
        v-for="n in shown"
        :key="n"
        type="button"
        role="option"
        class="ig__item"
        :class="{ 'is-active': model === n }"
        :aria-selected="model === n"
        :title="label(n)"
        :data-icon="n"
        @click="pick(n)"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="ICON_PATHS[n]" /></svg>
        <span>{{ label(n) }}</span>
      </button>
      <p v-if="!shown.length" class="ig__empty">{{ t('backoffice.icons.noMatch') }}</p>
    </div>
  </div>
</template>

<style scoped>
.ig {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 14px;
  background: #f6f7f8;
}
.ig__search {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 40px;
  padding: 0 12px;
  background: #ffffff;
  border: 1px solid #cbccd2;
  max-width: 320px;
}
.ig__search svg {
  width: 18px;
  height: 18px;
  fill: #5e606c;
}
.ig__search input {
  all: unset;
  flex: 1;
  font-size: 14px;
}
.ig__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(96px, 1fr));
  gap: 8px;
}
.ig__item {
  all: unset;
  box-sizing: border-box;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 12px 6px;
  background: #ffffff;
  border: 1px solid transparent;
  text-align: center;
}
.ig__item:hover {
  border-color: #1b1d26;
}
.ig__item.is-active {
  border-color: #00a587;
  box-shadow: inset 0 0 0 1px #00a587;
}
.ig__item:focus-visible {
  outline: 2px solid #1c5db3;
  outline-offset: 2px;
}
.ig__item svg {
  width: 26px;
  height: 26px;
  fill: #00846d;
}
.ig__item span {
  font-size: 12px;
  line-height: 1.3;
  color: #43454f;
  hyphens: auto;
  overflow-wrap: break-word;
}
/* Schmal: kleinere Zellen, sonst steht das Raster in zwei Spalten und das Formular wird sehr lang */
@media (max-width: 600px) {
  .ig__grid {
    grid-template-columns: repeat(auto-fill, minmax(68px, 1fr));
    gap: 6px;
  }
  .ig__item {
    padding: 10px 4px;
  }
  .ig__item span {
    font-size: 11px;
  }
}
.ig__empty {
  margin: 0;
  font-size: 13px;
  color: #43454f;
}
</style>
