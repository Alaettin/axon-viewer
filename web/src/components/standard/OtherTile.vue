<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router';
import { useI18n } from 'vue-i18n';
import TileHead from './TileHead.vue';
import icon from '../../assets/ds/icons/service.svg';
import type { Field } from '../../domain/standardModel';

defineProps<{ title: string; items: Field[]; allTo: RouteLocationRaw | null }>();
const { t } = useI18n();
</script>

<template>
  <article class="tile ot">
    <TileHead :icon="icon" tone="green" :title="title" />
    <dl class="ot__list">
      <div v-for="(f, i) in items" :key="i" class="ot__row">
        <dt>{{ f.label }}</dt>
        <dd>{{ f.value }}</dd>
      </div>
    </dl>
    <router-link v-if="allTo" :to="allTo" class="more-link">{{ t('standard.other.all') }}</router-link>
  </article>
</template>

<style scoped>
.ot {
  padding: 32px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.ot__list {
  margin: 0;
}
.ot__row {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding: 10px 0;
  border-top: 1px solid #e3e4e7;
  font-size: 14px;
}
.ot__row:last-child {
  border-bottom: 1px solid #e3e4e7;
}
dt {
  color: #43454f;
}
dd {
  margin: 0;
  font-weight: 700;
  text-align: right;
  overflow-wrap: anywhere;
}
@media (max-width: 759px) {
  .ot {
    padding: 22px 20px;
    gap: 14px;
  }
}
</style>
