<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router';

defineProps<{
  icon: string;
  tone: 'blue' | 'green' | 'violet';
  title: string;
  sub?: string;
  /** Link rechts im Kopf (nur Produktdaten auf dem Desktop) */
  linkTo?: RouteLocationRaw | null;
  linkText?: string;
}>();
</script>

<template>
  <div class="th">
    <span class="icon-tile" :class="`is-${tone}`"><img :src="icon" alt="" /></span>
    <div class="th__text">
      <h3 class="th__title">{{ title }}</h3>
      <span v-if="sub" class="th__sub">{{ sub }}</span>
    </div>
    <router-link v-if="linkTo && linkText" :to="linkTo" class="more-link th__link">{{ linkText }}</router-link>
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
  font-size: 14px;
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
  .th__link {
    display: none;
  }
}
</style>
