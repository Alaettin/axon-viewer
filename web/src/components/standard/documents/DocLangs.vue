<script setup lang="ts">
defineProps<{ langs: string[] }>();
</script>

<template>
  <span v-if="langs.length" class="dl">
    <span v-for="l in langs" :key="l">{{ l }}</span>
  </span>
</template>

<style scoped>
.dl {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 6px;
}
.dl span {
  font-size: 12px;
  font-weight: 700;
  padding: 2px 7px;
  border: 1px solid var(--av-line-strong);
}
</style>
