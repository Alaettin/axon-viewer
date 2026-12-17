<script setup lang="ts">
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import TileShell from './TileShell.vue';
import CountUp from './CountUp.vue';
import AllData from './AllData.vue';
import icon from '../../assets/ds/icons/lifecycle.svg';
import type { StandardModel } from '../../domain/standardModel';

/** Klassifikation, die wichtigsten Kennwerte, Produktbilder und alle Kennwerte nach Bereich. */
defineOptions({ inheritAttrs: false });
defineProps<{ technical: NonNullable<StandardModel['technical']> }>();
const { t } = useI18n();
const failedImages = ref(new Set<number>());
const groupsOpen = ref(false);
</script>

<template>
  <TileShell
    v-bind="$attrs"
    class="td"
    special
    :icon="icon"
    tone="green"
    :title="t('standard.technical.title')"
    :sub="t('standard.technical.sub')"
    :summary="t('standard.tile.values', technical.total)"
  >
    <template #default="{ visible }">
      <ul v-if="technical.classifications.length" class="td__classes" :aria-label="t('standard.technical.classes')">
        <li v-for="(c, i) in technical.classifications" :key="i" :title="c.name">
          <span class="td__system">{{ c.system }}</span>
          <span class="mono">{{ c.classId }}</span>
        </li>
      </ul>

      <div class="td__top">
        <div v-if="technical.items.length" class="td__grid stagger" :class="{ 'is-live': visible }">
          <div v-for="(f, i) in technical.items" :key="i" class="td__cell">
            <div class="td__value"><CountUp :text="f.value" /></div>
            <div class="td__label">{{ f.label }}</div>
          </div>
        </div>

        <div v-if="technical.images.length" class="td__images">
          <template v-for="(src, i) in technical.images" :key="i">
            <img v-if="!failedImages.has(i)" :src="src" :alt="t('standard.technical.image', { n: i + 1 })" @error="failedImages.add(i)" />
          </template>
        </div>
      </div>

      <div v-if="technical.total > technical.items.length" class="td__more">
        <button type="button" class="td__toggle" :aria-expanded="groupsOpen" data-test="technical-groups" @click="groupsOpen = !groupsOpen">
          <span>{{ t('standard.technical.groups', { n: technical.total }) }}</span>
          <span class="td__chev" :class="{ 'is-open': groupsOpen }" aria-hidden="true" />
        </button>
        <div class="td__groups-body" :class="{ 'is-open': groupsOpen }" :inert="!groupsOpen || undefined">
          <div class="td__groups-clip">
            <div class="td__groups">
              <section v-for="(g, gi) in technical.groups" :key="gi" class="td__group">
                <h4>{{ g.title }}</h4>
                <dl>
                  <div v-for="(f, i) in g.items" :key="i">
                    <dt>{{ f.label }}</dt>
                    <dd>{{ f.value }}</dd>
                  </div>
                </dl>
              </section>
            </div>
          </div>
        </div>
      </div>

      <AllData :nodes="technical.tree" />
    </template>
  </TileShell>
</template>

<style scoped>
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
.td__top {
  display: flex;
  flex-wrap: wrap;
  gap: 24px 40px;
  align-items: flex-start;
}
.td__grid {
  flex: 999 1 480px;
  min-width: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 200px), 1fr));
  gap: 16px;
}
.td__cell {
  padding: 18px 20px;
  background: var(--av-bg);
  border-radius: var(--av-card-radius);
  border-bottom: 2px solid transparent;
  transition:
    border-color 200ms var(--av-ease),
    background 200ms var(--av-ease);
}
.td__cell:hover {
  border-bottom-color: var(--av-primary);
  background: var(--av-primary-tint);
}
.td__value {
  font-family: var(--av-font-heading);
  font-size: 28px;
  font-weight: var(--av-heading-strong);
  letter-spacing: -0.02em;
  line-height: 1.1;
  overflow-wrap: anywhere;
}
.td__label {
  font-size: 13px;
  color: var(--av-muted);
  margin-top: 6px;
}
.td__images {
  flex: 1 1 200px;
  display: flex;
  gap: 12px;
  overflow-x: auto;
}
.td__images img {
  flex: 0 0 auto;
  height: 140px;
  width: auto;
  max-width: 220px;
  object-fit: contain;
  background: var(--av-bg);
}
.td__toggle {
  all: unset;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  color: var(--av-link);
  font-size: 15px;
  font-weight: 600;
}
.td__toggle:hover {
  color: var(--av-link-hover);
}
.td__toggle:focus-visible {
  outline: 2px solid var(--av-hero);
  outline-offset: 3px;
}
.td__chev {
  width: 7px;
  height: 7px;
  border-right: 2px solid currentColor;
  border-bottom: 2px solid currentColor;
  transform: translateY(-2px) rotate(45deg);
  transition: transform 240ms var(--av-ease);
}
.td__chev.is-open {
  transform: translateY(2px) rotate(-135deg);
}
.td__groups-body {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows 380ms var(--av-ease);
}
.td__groups-body.is-open {
  grid-template-rows: 1fr;
}
.td__groups-clip {
  min-height: 0;
  overflow: hidden;
}
.td__groups {
  columns: 3 300px;
  column-gap: 40px;
  padding-top: 8px;
}
.td__group {
  break-inside: avoid;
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
  .td__grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
  .td__cell {
    padding: 14px;
  }
  .td__value {
    font-size: 22px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .td__groups-body,
  .td__chev {
    transition: none;
  }
}
</style>
