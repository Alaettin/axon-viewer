<script setup lang="ts">
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import TileHead from './TileHead.vue';
import AllData from './AllData.vue';
import icon from '../../assets/ds/icons/lifecycle.svg';
import type { StandardModel } from '../../domain/standardModel';

/** Klassifikation, die wichtigsten Kennwerte, Produktbilder und alle Kennwerte nach Bereich. */
defineProps<{ technical: NonNullable<StandardModel['technical']> }>();
const { t } = useI18n();
const failedImages = ref(new Set<number>());
</script>

<template>
  <article class="tile td">
    <TileHead :icon="icon" tone="green" :title="t('standard.technical.title')" :sub="t('standard.technical.sub')" />

    <ul v-if="technical.classifications.length" class="td__classes" :aria-label="t('standard.technical.classes')">
      <li v-for="(c, i) in technical.classifications" :key="i" :title="c.name">
        <span class="td__system">{{ c.system }}</span>
        <span class="mono">{{ c.classId }}</span>
      </li>
    </ul>

    <div v-if="technical.items.length" class="td__grid">
      <div v-for="(f, i) in technical.items" :key="i" class="td__cell">
        <div class="td__value">{{ f.value }}</div>
        <div class="td__label">{{ f.label }}</div>
      </div>
    </div>

    <div v-if="technical.images.length" class="td__images">
      <template v-for="(src, i) in technical.images" :key="i">
        <img v-if="!failedImages.has(i)" :src="src" :alt="t('standard.technical.image', { n: i + 1 })" @error="failedImages.add(i)" />
      </template>
    </div>

    <details v-if="technical.total > technical.items.length" class="td__groups">
      <summary>{{ t('standard.technical.groups', { n: technical.total }) }}</summary>
      <section v-for="(g, gi) in technical.groups" :key="gi" class="td__group">
        <h4>{{ g.title }}</h4>
        <dl>
          <div v-for="(f, i) in g.items" :key="i">
            <dt>{{ f.label }}</dt>
            <dd>{{ f.value }}</dd>
          </div>
        </dl>
      </section>
    </details>

    <AllData :nodes="technical.tree" />
  </article>
</template>

<style scoped>
.td {
  padding: 32px;
  display: flex;
  flex-direction: column;
  gap: 24px;
}
.td__classes {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.td__classes li {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 5px 10px;
  border-radius: 4px;
  background: var(--av-primary-tint);
  font-size: 12px;
}
.td__system {
  font-weight: 700;
}
.td__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1px;
  background: var(--av-line);
}
.td__cell {
  background: #ffffff;
  padding: 16px;
}
.td__cell:nth-child(odd) {
  padding-left: 0;
}
.td__value {
  font-family: var(--av-font-heading);
  font-size: 26px;
  font-weight: var(--av-heading-strong);
  letter-spacing: -0.02em;
  overflow-wrap: anywhere;
}
.td__label {
  font-size: 13px;
  color: var(--av-muted);
  margin-top: 4px;
}
.td__images {
  display: flex;
  gap: 12px;
  overflow-x: auto;
}
.td__images img {
  flex: 0 0 auto;
  height: 96px;
  width: auto;
  max-width: 160px;
  object-fit: contain;
  background: var(--av-bg);
}
.td__groups summary {
  cursor: pointer;
  color: var(--av-link);
  font-size: 15px;
  font-weight: 600;
}
.td__groups summary:focus-visible {
  outline: 2px solid var(--av-hero);
  outline-offset: 3px;
}
.td__group {
  margin-top: 18px;
}
.td__group h4 {
  margin: 0 0 6px;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: var(--av-eyebrow-tracking);
  text-transform: uppercase;
  color: var(--av-link);
}
.td__group dl {
  margin: 0;
}
.td__group dl > div {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding: 8px 0;
  border-top: 1px solid var(--av-line);
  font-size: calc(var(--av-base-size) - 2px);
}
.td__group dt {
  color: var(--av-muted);
}
.td__group dd {
  margin: 0;
  font-weight: 600;
  text-align: right;
  overflow-wrap: anywhere;
}
@media (max-width: 759px) {
  .td {
    padding: 22px 20px;
    gap: 16px;
  }
  .td__value {
    font-size: 22px;
  }
}
</style>
