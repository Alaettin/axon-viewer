<script setup lang="ts">
/** Umschalter Kacheln/Liste über den Bereichen, in Business und DPP. */
import { useI18n } from 'vue-i18n';
import { mdiFormatListBulleted, mdiViewGridOutline } from '@mdi/js';
import type { LayoutKind } from '@axon-viewer/shared';

defineProps<{ offered: readonly LayoutKind[]; layout: LayoutKind }>();
const emit = defineEmits<{ select: [kind: LayoutKind] }>();
const { t } = useI18n();
</script>

<template>
  <div class="layout-switch" role="group" :aria-label="t('standard.layout.label')">
    <button v-for="k in offered" :key="k" type="button" :aria-pressed="layout === k" :data-test="`layout-${k}`" :title="t(`standard.layout.${k}`)" @click="emit('select', k)">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="k === 'tiles' ? mdiViewGridOutline : mdiFormatListBulleted" /></svg>
      <span>{{ t(`standard.layout.${k}`) }}</span>
    </button>
  </div>
</template>

<style scoped>
.layout-switch {
  display: flex;
  gap: 2px;
  padding: 4px;
  background: #ffffff;
  border-radius: var(--av-button-radius);
}
.layout-switch button {
  all: unset;
  cursor: pointer;
  height: 40px;
  padding: 0 16px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  border-radius: var(--av-button-radius);
  font-size: 14px;
  font-weight: 600;
  color: var(--av-muted);
}
.layout-switch button[aria-pressed='true'] {
  background: var(--av-text);
  color: #ffffff;
}
.layout-switch button:focus-visible {
  outline: 2px solid var(--av-hero);
  outline-offset: 2px;
}
.layout-switch svg {
  width: 20px;
  height: 20px;
  fill: currentColor;
}
@media (max-width: 759px) {
  .layout-switch button {
    padding: 0 12px;
  }
  .layout-switch button span {
    display: none;
  }
}
</style>
