<script setup lang="ts">
/** Eine Spezialkachel mit dem Entwurf: dieselben Bauteile wie im Viewer, geöffnet, Variante und Symbol aus dem Entwurf. */
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { KNOWN_TILE_SEMANTICS, type TileKind, type ViewerConfig } from '@axon-viewer/shared';
import PreviewFrame from './PreviewFrame.vue';
import NameplateTile from '../standard/NameplateTile.vue';
import TechnicalTile from '../standard/TechnicalTile.vue';
import DocumentsTile from '../standard/DocumentsTile.vue';
import CarbonTile from '../standard/CarbonTile.vue';
import { buildStandardModel } from '../../domain/standardModel';
import { semanticIdOf } from '../../domain/aasHelpers';
import { iconFor } from '../../domain/iconLibrary';
import type { AssetAdministrationShell, Submodel } from '../../domain/aasTypes';

const props = defineProps<{
  config: ViewerConfig;
  kind: TileKind;
  shell: AssetAdministrationShell;
  submodels: Submodel[];
  itemId: string;
  device: 'desktop' | 'mobile';
}>();
const { t, locale } = useI18n();

const model = computed(() =>
  buildStandardModel(props.shell, props.submodels, { baseUrl: props.config.server.baseUrl, locale: locale.value, itemId: props.itemId, header: props.config.header, tiles: props.config.tiles }),
);
const source = computed(() => {
  const m = model.value;
  const id = props.kind === 'nameplate' ? m.nameplate?.submodelId : props.kind === 'technical' ? m.technical?.submodelId : props.kind === 'handover' ? m.documents?.submodelId : m.carbon?.submodelId;
  return props.submodels.find((s) => s.id === id);
});
const icon = computed(() => iconFor(source.value ? semanticIdOf(source.value) : KNOWN_TILE_SEMANTICS[props.kind][0].id, props.config.icons));
</script>

<template>
  <PreviewFrame :branding="config.branding" :device="device" padded :data-testid="`tile-preview-${kind}`">
    <NameplateTile v-if="kind === 'nameplate' && model.nameplate" :nameplate="model.nameplate" :variant="config.tileVariants.nameplate" :icon="icon" :open="true" />
    <TechnicalTile v-else-if="kind === 'technical' && model.technical" :technical="model.technical" :variant="config.tileVariants.technical" :icon="icon" :open="true" />
    <DocumentsTile v-else-if="kind === 'handover' && model.documents" :documents="model.documents" :variant="config.tileVariants.handover" :icon="icon" :open="true" />
    <CarbonTile v-else-if="kind === 'carbon' && model.carbon" :carbon="model.carbon" :variant="config.tileVariants.carbon" :icon="icon" :open="true" />
    <p v-else class="tp__missing">{{ t('backoffice.tiles.missingInTest') }}</p>
  </PreviewFrame>
</template>

<style scoped>
.tp__missing {
  margin: 0;
  padding: 32px;
  background: #ffffff;
  font-size: 15px;
  color: var(--av-muted);
}
</style>
