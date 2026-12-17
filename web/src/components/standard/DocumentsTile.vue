<script setup lang="ts">
/** Dokumentation: Hülle und Zustand über TileShell, Inhalt je Variante aus dem Backoffice (Kacheln). */
import { useI18n } from 'vue-i18n';
import type { TileVariants } from '@axon-viewer/shared';
import TileShell from './TileShell.vue';
import AllData from './AllData.vue';
import DocumentsGrouped from './documents/DocumentsGrouped.vue';
import DocumentsLibrary from './documents/DocumentsLibrary.vue';
import DocumentsFeatured from './documents/DocumentsFeatured.vue';
import type { StandardModel } from '../../domain/standardModel';

defineOptions({ inheritAttrs: false });
withDefaults(defineProps<{ documents: NonNullable<StandardModel['documents']>; variant?: TileVariants['handover'] }>(), { variant: 'grouped' });
const { t } = useI18n();
</script>

<template>
  <TileShell
    id="dokumente"
    v-bind="$attrs"
    class="docs"
    special
    :title="t('standard.documents.title')"
    :data-variant="variant"
  >
    <DocumentsLibrary v-if="variant === 'library'" :documents="documents" />
    <DocumentsFeatured v-else-if="variant === 'featured'" :documents="documents" />
    <DocumentsGrouped v-else :documents="documents" />
    <AllData :nodes="documents.tree" />
  </TileShell>
</template>
