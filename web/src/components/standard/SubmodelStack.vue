<script setup lang="ts">
/**
 * Die Bereiche unter dem Kopf: eine Kachel je Teilmodell, Spezialkacheln für die bekannten Arten.
 * Business und DPP zeigen dieselbe Liste; das Auf- und Zuklappen merkt sich die Liste selbst.
 */
import { computed, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type { LayoutKind, TileKind, ViewerConfig } from '@axon-viewer/shared';
import NameplateTile from './NameplateTile.vue';
import CarbonTile from './CarbonTile.vue';
import TechnicalTile from './TechnicalTile.vue';
import DocumentsTile from './DocumentsTile.vue';
import SubmodelTile from './SubmodelTile.vue';
import type { StandardModel } from '../../domain/standardModel';
import { humanize, type TileEntry } from '../../domain/tileList';
import { iconFor } from '../../domain/iconLibrary';

const props = defineProps<{
  tiles: TileEntry[];
  model: StandardModel;
  config: ViewerConfig;
  layout: LayoutKind;
  /** Bedarfsmodus: Bereiche, die noch nicht laden, starten zugeklappt */
  onDemand: boolean;
  /** Wechselt das Produkt, gilt wieder der Ausgangszustand */
  itemId: string;
}>();
const emit = defineEmits<{ request: [id: string]; retry: [id: string] }>();
const { t } = useI18n();

/*
 * Auf- und Zuklappen. Liste: sofort laden → alles offen; Bedarfsmodus → offen, was ohnehin lädt (Kopfquellen), Rest zu.
 * Kacheln: alles geschlossen, bis der Besucher eine Kachel öffnet.
 */
const openState = ref<Record<string, boolean>>({});
watch([() => props.itemId, () => props.layout], () => (openState.value = {}));
const isOpen = (e: TileEntry) => openState.value[e.id] ?? (props.layout === 'list' && (!props.onDemand || e.state !== 'idle'));
function setOpen(e: TileEntry, open: boolean) {
  openState.value = { ...openState.value, [e.id]: open };
  if (open) emit('request', e.id);
}
/** Für „Alle auf-/zuklappen“: Aufklappen fordert wie ein einzelner Klick die noch nicht geladenen Teilmodelle an */
const allOpen = computed(() => props.tiles.length > 0 && props.tiles.every(isOpen));
function setAll(open: boolean) {
  openState.value = Object.fromEntries(props.tiles.map((e) => [e.id, open]));
  if (open) for (const e of props.tiles) emit('request', e.id);
}
defineExpose({ allOpen, setAll });

const KIND_TITLE: Record<TileKind, string> = { nameplate: 'standard.nameplate.title', technical: 'standard.technical.title', handover: 'standard.documents.title', carbon: 'standard.carbon.title' };
const pendingTitle = (e: TileEntry) => e.other?.title ?? (e.kind ? t(KIND_TITLE[e.kind]) : humanize(e.name));
const iconOf = (e: TileEntry) => iconFor(e.semanticId, props.config.icons);
</script>

<template>
  <div class="stack" :class="`is-${layout}`" :data-layout="layout" :data-loading="onDemand ? 'onDemand' : 'eager'">
    <template v-for="(e, i) in tiles" :key="e.id">
      <NameplateTile
        v-if="e.special === 'nameplate'"
        :nameplate="model.nameplate!"
        :variant="config.tileVariants.nameplate"
        :icon="iconOf(e)"
        :layout="layout"
        :index="i"
        :open="isOpen(e)"
        @update:open="setOpen(e, $event)"
      />
      <TechnicalTile
        v-else-if="e.special === 'technical'"
        :technical="model.technical!"
        :variant="config.tileVariants.technical"
        :icon="iconOf(e)"
        :layout="layout"
        :index="i"
        :open="isOpen(e)"
        @update:open="setOpen(e, $event)"
      />
      <DocumentsTile
        v-else-if="e.special === 'handover'"
        :documents="model.documents!"
        :variant="config.tileVariants.handover"
        :icon="iconOf(e)"
        :layout="layout"
        :index="i"
        :open="isOpen(e)"
        @update:open="setOpen(e, $event)"
      />
      <CarbonTile
        v-else-if="e.special === 'carbon'"
        :carbon="model.carbon!"
        :variant="config.tileVariants.carbon"
        :icon="iconOf(e)"
        :layout="layout"
        :index="i"
        :open="isOpen(e)"
        @update:open="setOpen(e, $event)"
      />
      <SubmodelTile
        v-else
        :title="pendingTitle(e)"
        :nodes="e.other?.tree"
        :state="e.state"
        :error="e.error"
        :special="!!e.kind"
        :icon="iconOf(e)"
        :layout="layout"
        :index="i"
        :open="isOpen(e)"
        :data-submodel="e.name"
        @update:open="setOpen(e, $event)"
        @retry="emit('retry', e.id)"
      />
    </template>
  </div>
</template>

<style scoped>
.stack.is-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.stack.is-tiles {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 1fr));
  gap: 20px;
}
@media (max-width: 759px) {
  .stack.is-list,
  .stack.is-tiles {
    gap: 10px;
  }
}
</style>
