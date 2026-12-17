<script setup lang="ts">
/** Technische Daten: Hülle und Zustand über TileShell, Inhalt je Variante aus dem Backoffice (Kacheln). */
import { useI18n } from 'vue-i18n';
import type { TileVariants } from '@axon-viewer/shared';
import TileShell from './TileShell.vue';
import AllData from './AllData.vue';
import TechnicalKeyfigures from './technical/TechnicalKeyfigures.vue';
import TechnicalTable from './technical/TechnicalTable.vue';
import type { StandardModel } from '../../domain/standardModel';

defineOptions({ inheritAttrs: false });
withDefaults(defineProps<{ technical: NonNullable<StandardModel['technical']>; variant?: TileVariants['technical'] }>(), { variant: 'keyfigures' });
const { t } = useI18n();
</script>

<template>
  <TileShell
    v-bind="$attrs"
    class="td"
    special
    :title="t('standard.technical.title')"
    :sub="t('standard.technical.sub')"
    :summary="t('standard.tile.values', technical.total)"
    :data-variant="variant"
  >
    <TechnicalTable v-if="variant === 'table'" :technical="technical" />
    <TechnicalKeyfigures v-else :technical="technical" />
    <AllData :nodes="technical.tree" />
  </TileShell>
</template>
