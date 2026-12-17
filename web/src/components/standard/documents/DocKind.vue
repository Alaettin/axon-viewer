<script setup lang="ts">
/** Dateiart als kleines Etikett (PDF, CAD …) */
defineProps<{ kind: string; size?: 'tag' | 'sheet' }>();
</script>

<template>
  <span class="dk" :class="[`is-${size ?? 'tag'}`, { 'is-pdf': kind === 'PDF' }]">{{ kind }}</span>
</template>

<style scoped>
.dk {
  flex: none;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.06em;
  background: var(--av-line);
  color: var(--av-text);
}
.dk.is-pdf {
  background: var(--av-primary-tint);
  color: var(--av-link);
}
.dk.is-tag {
  padding: 3px 7px;
}
.dk.is-sheet {
  width: 44px;
  height: 56px;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  padding-bottom: 6px;
  box-sizing: border-box;
}
</style>
