<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import TileHead from './TileHead.vue';
import SubmodelTree from './SubmodelTree.vue';
import icon from '../../assets/ds/icons/service.svg';
import type { DataNode } from '../../domain/dataTree';

/** Teilmodell ohne eigene Kachel: alle Elemente direkt als Baum. */
defineProps<{ title: string; nodes: DataNode[] }>();
const { t } = useI18n();
</script>

<template>
  <article class="tile smt" data-test="submodel-tile">
    <TileHead :icon="icon" tone="green" :title="title" :sub="t('standard.other.sub')" />
    <SubmodelTree :nodes="nodes" />
  </article>
</template>

<style scoped>
.smt {
  padding: 32px;
  display: flex;
  flex-direction: column;
  gap: 20px;
  min-width: 0;
}
@media (max-width: 759px) {
  .smt {
    padding: 22px 20px;
    gap: 14px;
  }
}
</style>
