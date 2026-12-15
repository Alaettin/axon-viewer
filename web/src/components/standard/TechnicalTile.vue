<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router';
import { useI18n } from 'vue-i18n';
import TileHead from './TileHead.vue';
import icon from '../../assets/ds/icons/lifecycle.svg';
import type { Field } from '../../domain/standardModel';

defineProps<{ items: Field[]; allTo: RouteLocationRaw | null }>();
const { t } = useI18n();
</script>

<template>
  <article class="tile td">
    <TileHead :icon="icon" tone="green" :title="t('standard.technical.title')" :sub="t('standard.technical.sub')" />
    <div class="td__grid">
      <div v-for="(f, i) in items" :key="i" class="td__cell">
        <div class="td__value">{{ f.value }}</div>
        <div class="td__label">{{ f.label }}</div>
      </div>
    </div>
    <router-link v-if="allTo" :to="allTo" class="more-link">{{ t('standard.technical.all') }}</router-link>
  </article>
</template>

<style scoped>
.td {
  padding: 32px;
  display: flex;
  flex-direction: column;
  gap: 24px;
}
.td__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1px;
  background: #e3e4e7;
}
.td__cell {
  background: #ffffff;
  padding: 16px;
}
.td__cell:nth-child(odd) {
  padding-left: 0;
}
.td__value {
  font-size: 26px;
  font-weight: var(--av-heading-strong);
  letter-spacing: -0.02em;
  overflow-wrap: anywhere;
}
.td__label {
  font-size: 13px;
  color: #43454f;
  margin-top: 4px;
}
@media (max-width: 759px) {
  .td {
    padding: 22px 20px;
    gap: 16px;
  }
  .td__value {
    font-size: 22px;
  }
}
</style>
