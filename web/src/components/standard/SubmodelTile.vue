<script setup lang="ts">
import TileShell from './TileShell.vue';
import SubmodelTree from './SubmodelTree.vue';
import type { DataNode } from '../../domain/dataTree';

/** Teilmodell ohne eigene Kachel: alle Elemente direkt als Baum. Ungeladen nur Kopf, Zustand über TileShell. */
defineOptions({ inheritAttrs: false });
defineProps<{ title: string; nodes?: DataNode[] }>();
</script>

<template>
  <TileShell v-bind="$attrs" :title="title" data-test="submodel-tile">
    <SubmodelTree v-if="nodes" :nodes="nodes" />
  </TileShell>
</template>
