<script setup lang="ts">
/** Kopf jeder Backoffice-Seite: nur der Titel. Gespeichert wird über die Leiste unten rechts. */
defineProps<{ title: string }>();
</script>

<template>
  <div class="bh">
    <h1 class="bh__title">{{ title }}</h1>
    <div v-if="$slots.actions" class="bh__actions"><slot name="actions" /></div>
  </div>
</template>

<style scoped>
.bh {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: flex-end;
  justify-content: space-between;
}
.bh__title {
  font-size: 32px;
  line-height: 1.15;
  letter-spacing: -0.02em;
  font-weight: 700;
}
.bh__actions {
  display: flex;
  gap: 10px;
  align-items: center;
  flex-wrap: wrap;
}
</style>
