<script setup lang="ts">
/** Kopf jeder Backoffice-Seite: Titel und ein Satz dazu. Gespeichert wird über die Leiste unten rechts. */
defineProps<{ title: string; sub?: string }>();
</script>

<template>
  <div class="bh">
    <div class="bh__text">
      <h1 class="bh__title">{{ title }}</h1>
      <p v-if="sub" class="bh__sub">{{ sub }}</p>
    </div>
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
.bh__text {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.bh__title {
  font-size: 32px;
  line-height: 1.15;
  letter-spacing: -0.02em;
  font-weight: 700;
}
.bh__sub {
  margin: 0;
  font-size: 15px;
  color: #43454f;
}
.bh__actions {
  display: flex;
  gap: 10px;
  align-items: center;
  flex-wrap: wrap;
}
</style>
