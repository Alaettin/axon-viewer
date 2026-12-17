<script setup lang="ts">
/** CO₂-Fußabdruck: Hülle und Zustand über TileShell, Inhalt je Variante aus dem Backoffice (Kacheln). */
import { useI18n } from 'vue-i18n';
import type { TileVariants } from '@axon-viewer/shared';
import TileShell from './TileShell.vue';
import AllData from './AllData.vue';
import CarbonBar from './carbon/CarbonBar.vue';
import CarbonPanel from './carbon/CarbonPanel.vue';
import type { StandardModel } from '../../domain/standardModel';

defineOptions({ inheritAttrs: false });
withDefaults(defineProps<{ carbon: NonNullable<StandardModel['carbon']>; variant?: TileVariants['carbon'] }>(), { variant: 'bar' });
const { t } = useI18n();
</script>

<template>
  <TileShell
    v-bind="$attrs"
    class="co2"
    special
    :title="t('standard.carbon.title')"
    :sub="t('standard.carbon.sub')"
    :summary="`${carbon.total} ${t('standard.carbon.unit')}`"
    :data-variant="variant"
  >
    <CarbonPanel v-if="variant === 'panel'" :carbon="carbon" />
    <CarbonBar v-else :carbon="carbon" />
    <AllData :nodes="carbon.tree" />
  </TileShell>
</template>
