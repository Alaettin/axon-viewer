<script setup lang="ts">
import type { I18nText } from '@axon-viewer/shared';

/** Ein Text in Englisch (Pflicht für den Rückfall) und Deutsch. */
defineProps<{ id: string; placeholder?: string }>();
const model = defineModel<I18nText>({ required: true });
</script>

<template>
  <div class="i18n">
    <label class="i18n__row">
      <span class="i18n__lang">EN</span>
      <input :id="`${id}-en`" v-model="model.en" class="av-input" :placeholder="placeholder" maxlength="200" />
    </label>
    <label class="i18n__row">
      <span class="i18n__lang">DE</span>
      <input :id="`${id}-de`" :value="model.de ?? ''" class="av-input" :placeholder="model.en || placeholder" maxlength="200" @input="model.de = ($event.target as HTMLInputElement).value" />
    </label>
  </div>
</template>

<style scoped>
.i18n {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
.i18n__row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.i18n__lang {
  flex: 0 0 auto;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.06em;
  color: #43454f;
}
.i18n .av-input {
  flex: 1 1 auto;
  min-width: 0;
  padding: 9px 12px;
  font-size: 15px;
}
@media (max-width: 759px) {
  .i18n {
    grid-template-columns: 1fr;
  }
}
</style>
