<script setup lang="ts">
import { computed } from 'vue';
import { create } from 'qrcode';
import { idLinkMarkParts, isFilledCorner } from '../../domain/idLinkMark';

const props = defineProps<{
  /** Inhalt des QR-Codes */
  value: string;
  /** assetKind der Schale: Instance füllt die Ecke, Type lässt sie leer */
  kind?: string;
  label: string;
}>();
const emit = defineEmits<{ copy: [] }>();

const parts = computed(() => {
  try {
    return idLinkMarkParts(create(props.value, { errorCorrectionLevel: 'M' }).modules, props.kind);
  } catch {
    return null; // zu lang für einen QR-Code
  }
});
</script>

<template>
  <button
    v-if="parts"
    type="button"
    class="idlink"
    :title="label"
    :aria-label="label"
    :data-corner="isFilledCorner(kind) ? 'filled' : 'open'"
    @click="emit('copy')"
  >
    <svg :viewBox="`0 0 ${parts.units} ${parts.units}`" shape-rendering="crispEdges" aria-hidden="true">
      <rect :width="parts.units" :height="parts.units" fill="#ffffff" />
      <path :d="parts.framePath" fill-rule="evenodd" fill="currentColor" shape-rendering="geometricPrecision" />
      <path v-if="parts.cornerPath" class="idlink__corner" :d="parts.cornerPath" fill="currentColor" shape-rendering="geometricPrecision" />
      <path :d="parts.modulesPath" fill="currentColor" />
    </svg>
  </button>
</template>

<style scoped>
.idlink {
  display: block;
  width: 100%;
  padding: 0;
  border: 0;
  background: #ffffff;
  color: #1b1d26;
  cursor: copy;
  line-height: 0;
}
.idlink svg {
  width: 100%;
  height: auto;
  display: block;
}
.idlink:focus-visible {
  outline: 2px solid var(--av-primary);
  outline-offset: 4px;
}
</style>
