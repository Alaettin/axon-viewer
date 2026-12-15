<script setup lang="ts">
import { ref, useId } from 'vue';
import { useI18n } from 'vue-i18n';
import SubmodelTree from './SubmodelTree.vue';
import type { DataNode } from '../../domain/dataTree';

/** „Alle Daten anzeigen“ unter einer Kachel: klappt den vollständigen Baum des Teilmodells auf. */
defineProps<{ nodes: DataNode[] }>();
const { t } = useI18n();
const open = ref(false);
const id = useId();
</script>

<template>
  <div v-if="nodes.length" class="ad">
    <button type="button" class="ad__toggle" :aria-expanded="open" :aria-controls="id" data-test="all-data" @click="open = !open">
      <span>{{ open ? t('standard.allData.hide') : t('standard.allData.show') }}</span>
      <span class="ad__chev" :class="{ 'is-open': open }" aria-hidden="true" />
    </button>
    <div v-if="open" :id="id" class="ad__body">
      <SubmodelTree :nodes="nodes" />
    </div>
  </div>
</template>

<style scoped>
.ad {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: auto;
}
.ad__toggle {
  all: unset;
  cursor: pointer;
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  color: var(--av-link);
  font-size: 15px;
  font-weight: 600;
}
.ad__toggle:hover {
  color: var(--av-link-hover);
}
.ad__toggle:focus-visible {
  outline: 2px solid var(--av-hero);
  outline-offset: 3px;
}
.ad__chev {
  width: 7px;
  height: 7px;
  border-right: 2px solid currentColor;
  border-bottom: 2px solid currentColor;
  transform: translateY(-2px) rotate(45deg);
  transition: transform 160ms var(--av-ease);
}
.ad__chev.is-open {
  transform: translateY(2px) rotate(-135deg);
}
.ad__body {
  border-top: 1px solid var(--av-line);
  padding-top: 4px;
}
</style>
