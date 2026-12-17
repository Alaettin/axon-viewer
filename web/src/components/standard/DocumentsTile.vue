<script setup lang="ts">
/** Dokumentation: Hülle und Zustand über TileShell, Inhalt je Variante aus dem Backoffice (Kacheln). */
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { TileVariants } from '@axon-viewer/shared';
import TileShell from './TileShell.vue';
import AllData from './AllData.vue';
import DocumentsGrouped from './documents/DocumentsGrouped.vue';
import DocumentsLibrary from './documents/DocumentsLibrary.vue';
import DocumentsFeatured from './documents/DocumentsFeatured.vue';
import { classesOf } from './documents/docs';
import type { StandardModel } from '../../domain/standardModel';

defineOptions({ inheritAttrs: false });
const props = withDefaults(defineProps<{ documents: NonNullable<StandardModel['documents']>; variant?: TileVariants['handover'] }>(), { variant: 'grouped' });
const { t } = useI18n();
const sub = computed(() => {
  const n = classesOf(props.documents.items, '').length;
  return n > 1 ? t('standard.documents.inClasses', { n }) : t('standard.documents.sub');
});
</script>

<template>
  <TileShell
    id="dokumente"
    v-bind="$attrs"
    class="docs"
    special
    :title="t('standard.documents.title')"
    :sub="sub"
    :summary="t('standard.tile.documents', documents.total)"
    :data-variant="variant"
  >
    <DocumentsLibrary v-if="variant === 'library'" :documents="documents" />
    <DocumentsFeatured v-else-if="variant === 'featured'" :documents="documents" />
    <DocumentsGrouped v-else :documents="documents" />
    <AllData :nodes="documents.tree" />
  </TileShell>
</template>
