<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import TileHead from './TileHead.vue';
import AllData from './AllData.vue';
import type { DataNode } from '../../domain/dataTree';
import icon from '../../assets/ds/icons/collaboration.svg';

defineProps<{ root: string; children: string[]; tree: DataNode[] }>();
const { t } = useI18n();
</script>

<template>
  <article class="tile st">
    <TileHead :icon="icon" tone="green" :title="t('standard.structure.title')" :sub="t('standard.structure.sub')" />
    <div class="st__tree">
      <span class="st__root">{{ root }}</span>
      <template v-if="children.length">
        <span class="st__stem" />
        <span class="st__bar" :style="{ width: children.length > 1 ? `${100 - 100 / Math.min(children.length, 3)}%` : '0' }" />
        <div class="st__kids" :style="{ gridTemplateColumns: `repeat(${Math.min(children.length, 3)}, minmax(0, 1fr))` }">
          <div v-for="(c, i) in children" :key="i" class="st__kid">
            <span class="st__stem" />
            <span class="st__box">{{ c }}</span>
          </div>
        </div>
      </template>
    </div>
    <AllData :nodes="tree" />
  </article>
</template>

<style scoped>
.st {
  padding: 32px;
  display: flex;
  flex-direction: column;
  gap: 24px;
}
.st__tree {
  display: flex;
  flex-direction: column;
  align-items: center;
}
.st__root {
  background: var(--av-hero);
  color: var(--av-on-hero);
  font-size: 14px;
  font-weight: 700;
  padding: 10px 16px;
  text-align: center;
}
.st__stem {
  width: 2px;
  height: 16px;
  background: #cbccd2;
}
.st__bar {
  height: 2px;
  background: #cbccd2;
}
.st__kids {
  display: grid;
  width: 100%;
  gap: 8px;
}
.st__kid {
  display: flex;
  flex-direction: column;
  align-items: center;
}
.st__box {
  width: 100%;
  text-align: center;
  border: 1px solid #cbccd2;
  font-size: 13px;
  font-weight: 600;
  padding: 10px 4px;
  overflow-wrap: anywhere;
}
@media (max-width: 759px) {
  .st {
    padding: 22px 20px;
    gap: 16px;
  }
}
</style>
