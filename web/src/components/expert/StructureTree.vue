<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import AvInput from '../ds/AvInput.vue';
import type { Submodel } from '../../domain/aasTypes';
import { countElements, visibleTree, type TreeNode } from '../../domain/expertModel';

const props = defineProps<{ submodels: Submodel[]; expanded: Set<string>; selectedKey: string | null; loading: boolean }>();
const emit = defineEmits<{ select: [node: TreeNode]; toggle: [node: TreeNode] }>();
const filter = defineModel<string>('filter', { default: '' });
const { t } = useI18n();

const rows = computed(() => visibleTree(props.submodels, props.expanded, filter.value));
const total = computed(() => countElements(props.submodels));

function onClick(node: TreeNode) {
  emit('select', node);
  if (node.hasChildren && !filter.value) emit('toggle', node);
}
</script>

<template>
  <nav :aria-label="t('expert.tree')" class="tree">
    <div class="tree__head">
      <div class="tree__meta">
        <span class="eyebrow">{{ t('expert.structure') }}</span>
        <span class="tree__count">{{ t('expert.counts', { sm: submodels.length, el: total }) }}</span>
      </div>
      <label for="tree-filter" class="sr">{{ t('expert.filterLabel') }}</label>
      <AvInput id="tree-filter" v-model="filter" :placeholder="t('expert.filter')" autocomplete="off" />
    </div>
    <div class="tree__rows">
      <button
        v-for="r in rows"
        :key="r.key"
        type="button"
        class="row"
        :class="{ 'is-selected': r.key === selectedKey }"
        :style="{ paddingLeft: `${12 + r.depth * 20}px` }"
        :aria-expanded="r.hasChildren ? r.expanded : undefined"
        :aria-current="r.key === selectedKey ? 'true' : undefined"
        @click="onClick(r)"
      >
        <span class="row__caret" aria-hidden="true">{{ r.hasChildren ? (r.expanded ? '▼' : '→') : '' }}</span>
        <span class="mono row__badge" :class="{ 'is-sm': r.depth === 0 }">{{ r.badge }}</span>
        <span class="mono row__label">{{ r.label }}</span>
      </button>
      <v-progress-linear v-if="loading" indeterminate color="primary" height="2" />
    </div>
  </nav>
</template>

<style scoped>
.tree {
  flex: 1 1 320px;
  max-width: 380px;
  background: #ffffff;
  box-shadow: 0 2px 6px rgba(27, 29, 38, 0.07);
  display: flex;
  flex-direction: column;
  align-self: flex-start;
  position: sticky;
  top: 88px;
  max-height: calc(100vh - 104px);
}
.tree__head {
  padding: 16px 12px 12px;
  border-bottom: 1px solid #e3e4e7;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.tree__meta {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  padding: 0 4px;
  gap: 8px;
}
.tree__count {
  font-size: 12px;
  color: #43454f;
}
.tree__rows {
  padding: 8px 0;
  overflow-y: auto;
}
.row {
  all: unset;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 34px;
  padding: 4px 12px;
  cursor: pointer;
}
.row:hover {
  background: #f6f7f8;
}
.row.is-selected {
  background: var(--av-primary-tint);
}
.row:focus-visible {
  outline: 2px solid #1c5db3;
  outline-offset: -2px;
}
.row__caret {
  width: 12px;
  font-size: 11px;
  color: #43454f;
  flex: 0 0 12px;
}
.row__badge {
  flex: 0 0 38px;
  text-align: center;
  font-size: 10px;
  font-weight: 700;
  padding: 2px 0;
  border-radius: 2px;
  color: var(--av-hero);
  background: var(--av-hero-tint);
}
.row__badge.is-sm {
  color: var(--av-on-hero);
  background: var(--av-hero);
}
.row__label {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  font-weight: 500;
}
.row.is-selected .row__label {
  font-weight: 700;
}
</style>
