<script setup lang="ts">
/** Alle Bereiche der Liste auf- oder zuklappen; gestaltet wie der Umschalter Kacheln/Liste. */
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { mdiUnfoldLessHorizontal, mdiUnfoldMoreHorizontal } from '@mdi/js';

const props = defineProps<{ allOpen: boolean }>();
const emit = defineEmits<{ toggle: [open: boolean] }>();
const { t } = useI18n();
const label = computed(() => (props.allOpen ? t('standard.expand.none') : t('standard.expand.all')));
</script>

<template>
  <div class="expand-all">
    <button type="button" data-test="expand-all" :aria-label="label" :title="label" @click="emit('toggle', !allOpen)">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="allOpen ? mdiUnfoldLessHorizontal : mdiUnfoldMoreHorizontal" /></svg>
      <span>{{ label }}</span>
    </button>
  </div>
</template>

<style scoped>
.expand-all {
  display: flex;
  padding: 4px;
  background: #ffffff;
  border-radius: var(--av-button-radius);
}
.expand-all button {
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
  white-space: nowrap;
  transition:
    background 160ms var(--av-ease),
    color 160ms var(--av-ease);
}
.expand-all button:hover {
  background: var(--av-primary-tint);
  color: var(--av-text);
}
.expand-all button:focus-visible {
  outline: 2px solid var(--av-hero);
  outline-offset: 2px;
}
.expand-all svg {
  width: 20px;
  height: 20px;
  fill: currentColor;
}
@media (max-width: 759px) {
  .expand-all button {
    padding: 0 12px;
  }
  .expand-all button span {
    display: none;
  }
}
@media (prefers-reduced-motion: reduce) {
  .expand-all button {
    transition: none;
  }
}
</style>
