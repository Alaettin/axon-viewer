<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import TileHead from './TileHead.vue';
import AllData from './AllData.vue';
import type { DataNode } from '../../domain/dataTree';
import icon from '../../assets/ds/icons/trend-down.svg';
import type { LifecycleEvent } from '../../domain/standardModel';

defineProps<{ events: LifecycleEvent[]; tree?: DataNode[] }>();
const { t, te } = useI18n();

function title(e: LifecycleEvent) {
  if (e.kind === 'produced') return t('standard.lifecycle.produced');
  if (e.kind === 'milestone' && e.text) {
    const key = `standard.lifecycle.milestone.${e.text}`;
    return te(key) ? t(key) : e.text;
  }
  return e.text ?? t('standard.lifecycle.record');
}
</script>

<template>
  <article class="tile lc">
    <TileHead :icon="icon" tone="blue" :title="t('standard.lifecycle.title')" />
    <ol class="lc__list">
      <li v-for="(e, i) in events" :key="i" class="lc__item">
        <span class="lc__rail">
          <span class="lc__dot" :class="{ 'is-open': !e.done }" />
          <span v-if="i < events.length - 1" class="lc__line" :class="{ 'is-done': e.done && events[i + 1]?.done }" />
        </span>
        <span class="lc__body" :class="{ 'is-last': i === events.length - 1 }">
          <span class="lc__title">{{ title(e) }}</span>
          <span class="lc__date">{{ e.dateLabel }}</span>
        </span>
      </li>
    </ol>
    <AllData v-if="tree" :nodes="tree" />
  </article>
</template>

<style scoped>
.lc {
  padding: 32px;
  display: flex;
  flex-direction: column;
  gap: 24px;
}
.lc__list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
}
.lc__item {
  display: flex;
  gap: 16px;
}
.lc__rail {
  display: flex;
  flex-direction: column;
  align-items: center;
}
.lc__dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--av-primary);
  margin-top: 4px;
  flex: 0 0 auto;
}
.lc__dot.is-open {
  background: transparent;
  border: 2px solid var(--av-hero);
}
.lc__line {
  flex: 1;
  width: 2px;
  background: #cbccd2;
}
.lc__line.is-done {
  background: var(--av-primary);
}
.lc__body {
  padding-bottom: 18px;
  display: flex;
  flex-direction: column;
}
.lc__body.is-last {
  padding-bottom: 0;
}
.lc__title {
  font-size: 15px;
  font-weight: 700;
}
.lc__date {
  font-size: 13px;
  color: #43454f;
}
@media (max-width: 759px) {
  .lc {
    padding: 22px 20px;
    gap: 16px;
  }
  .lc__item {
    gap: 14px;
  }
  .lc__body {
    padding-bottom: 14px;
  }
}
</style>
