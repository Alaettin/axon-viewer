<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import TileShell from './TileShell.vue';
import SubmodelTree from './SubmodelTree.vue';
import icon from '../../assets/ds/icons/service.svg';
import type { DataNode } from '../../domain/dataTree';

/** Teilmodell ohne eigene Kachel: alle Elemente direkt als Baum. Ungeladen nur Kopf, Zustand über TileShell. */
defineOptions({ inheritAttrs: false });
defineProps<{ title: string; nodes?: DataNode[] }>();
const { t } = useI18n();
</script>

<template>
  <TileShell v-bind="$attrs" :icon="icon" tone="green" :title="title" :sub="t('standard.other.sub')" data-test="submodel-tile">
    <SubmodelTree v-if="nodes" :nodes="nodes" />
  </TileShell>
</template>
