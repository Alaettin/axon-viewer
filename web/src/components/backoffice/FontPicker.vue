<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { FontInfo } from '../../api/viewerApi';
import { ensureFontLoaded } from '../../composables/useBranding';

/** Suche über alle Google-Schriften; jeder Eintrag zeigt sich in seiner eigenen Schrift. */
const props = defineProps<{ id: string; fonts: FontInfo[] }>();
const model = defineModel<string>({ required: true });
const { t } = useI18n();
const items = computed(() => (props.fonts.some((f) => f.family === model.value) ? props.fonts : [{ family: model.value, category: '', weights: [] }, ...props.fonts]));
const preview = (family: string) => {
  ensureFontLoaded(family, ['400']);
  return `"${family}", system-ui, sans-serif`;
};
const CATEGORY: Record<string, string> = { 'Sans Serif': 'sans', Serif: 'serif', Display: 'display', Handwriting: 'handwriting', Monospace: 'mono', System: 'system' };
const categoryLabel = (c: string) => (CATEGORY[c] ? t(`backoffice.branding.category.${CATEGORY[c]}`) : c);
</script>

<template>
  <v-autocomplete
    :id="id"
    v-model="model"
    :items="items"
    item-title="family"
    item-value="family"
    variant="outlined"
    density="comfortable"
    rounded="0"
    hide-details
    auto-select-first
    :menu-props="{ maxHeight: 360 }"
    class="font-picker"
  >
    <template #item="{ props: itemProps, item }">
      <v-list-item v-bind="itemProps" :title="undefined">
        <div class="font-picker__row">
          <span class="font-picker__name" :style="{ fontFamily: preview(item.family) }">{{ item.family }}</span>
          <span class="font-picker__cat">{{ categoryLabel(item.category) }}</span>
        </div>
      </v-list-item>
    </template>
    <template #selection="{ item }">
      <span :style="{ fontFamily: preview(item.family) }">{{ item.family }}</span>
    </template>
  </v-autocomplete>
</template>

<style scoped>
.font-picker__row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}
.font-picker__name {
  font-size: 17px;
}
.font-picker__cat {
  font-size: 12px;
  color: #43454f;
}
</style>
