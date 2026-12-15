<script setup lang="ts">
defineProps<{
  icon: string;
  tone: 'blue' | 'green' | 'violet';
  title: string;
  sub?: string;
}>();
</script>

<template>
  <div class="th">
    <span class="icon-tile" :class="`is-${tone}`"><img :src="icon" alt="" /></span>
    <div class="th__text">
      <h3 class="th__title">{{ title }}</h3>
      <span v-if="sub" class="th__sub">{{ sub }}</span>
    </div>
    <slot name="end" />
  </div>
</template>

<style scoped>
.th {
  display: flex;
  align-items: center;
  gap: 16px;
}
.th__text {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.th__title {
  font-size: 22px;
  font-weight: var(--av-heading-weight);
  line-height: 1.2;
}
.th__sub {
  font-size: calc(var(--av-base-size) - 2px);
  color: #43454f;
}
@media (max-width: 759px) {
  .th {
    gap: 12px;
  }
  .th__title {
    font-size: 18px;
  }
  .th__sub {
    font-size: 13px;
  }
}
</style>
