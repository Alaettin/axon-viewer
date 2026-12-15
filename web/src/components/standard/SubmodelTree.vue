<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import type { DataNode } from '../../domain/dataTree';
import { countNodes } from '../../domain/dataTree';

/** Alle Elemente eines Teilmodells; Gruppen klappen auf, Dateien öffnen sich. */
defineProps<{ nodes: DataNode[]; depth?: number }>();
const { t } = useI18n();
</script>

<template>
  <ul class="tree" :class="{ 'is-nested': (depth ?? 0) > 0 }" data-test="submodel-tree">
    <li v-for="n in nodes" :key="n.key" class="tree__item">
      <details v-if="n.children?.length" class="tree__group" :open="(depth ?? 0) === 0 && nodes.length <= 3">
        <summary class="tree__summary">
          <span class="tree__label">{{ n.label }}</span>
          <span v-if="n.value" class="tree__inline mono">{{ n.value }}</span>
          <span class="tree__count">{{ t('standard.allData.count', { n: countNodes(n.children) }) }}</span>
        </summary>
        <SubmodelTree :nodes="n.children" :depth="(depth ?? 0) + 1" />
      </details>
      <div v-else class="tree__row">
        <span class="tree__label">{{ n.label }}</span>
        <a v-if="n.href" class="tree__value tree__link" :href="n.href" target="_blank" rel="noopener">{{ n.value }}</a>
        <span v-else-if="n.value" class="tree__value">{{ n.value }}</span>
        <span v-else class="tree__value is-empty">{{ t('standard.allData.empty') }}</span>
      </div>
    </li>
  </ul>
</template>

<style scoped>
.tree {
  list-style: none;
  margin: 0;
  padding: 0;
}
.tree.is-nested {
  margin: 2px 0 6px 6px;
  padding-left: 14px;
  border-left: 2px solid var(--av-line);
}
.tree__row,
.tree__summary {
  display: flex;
  align-items: baseline;
  gap: 16px;
  padding: 9px 0;
  border-top: 1px solid var(--av-line);
  font-size: calc(var(--av-base-size) - 2px);
}
.tree > .tree__item:first-child > .tree__row,
.tree > .tree__item:first-child > .tree__group > .tree__summary {
  border-top: none;
}
.tree__summary {
  cursor: pointer;
  list-style: none;
  font-weight: 600;
}
.tree__summary::-webkit-details-marker {
  display: none;
}
.tree__summary::before {
  content: '';
  flex: 0 0 auto;
  width: 7px;
  height: 7px;
  margin-right: -6px;
  border-right: 2px solid currentColor;
  border-bottom: 2px solid currentColor;
  transform: translateY(-2px) rotate(-45deg);
  transition: transform 160ms var(--av-ease);
}
.tree__group[open] > .tree__summary::before {
  transform: translateY(-4px) rotate(45deg);
}
.tree__summary:focus-visible {
  outline: 2px solid var(--av-hero);
  outline-offset: 2px;
}
.tree__label {
  flex: 1 1 45%;
  min-width: 0;
  color: var(--av-muted);
  overflow-wrap: anywhere;
}
.tree__summary .tree__label {
  color: var(--av-text);
}
.tree__inline {
  font-size: 12px;
  color: var(--av-muted);
  font-weight: 400;
  overflow-wrap: anywhere;
}
.tree__count {
  flex: 0 0 auto;
  font-size: 12px;
  font-weight: 500;
  color: var(--av-muted);
}
.tree__value {
  flex: 1 1 55%;
  min-width: 0;
  text-align: right;
  font-weight: 600;
  overflow-wrap: anywhere;
  white-space: pre-line;
}
.tree__value.is-empty {
  color: #8a8d96;
  font-weight: 400;
}
.tree__link {
  color: var(--av-link);
  text-decoration: none;
}
.tree__link:hover {
  text-decoration: underline;
}
@media (max-width: 759px) {
  .tree__row {
    flex-direction: column;
    gap: 2px;
  }
  .tree__value {
    text-align: left;
  }
}
</style>
