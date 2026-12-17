<script setup lang="ts">
/** Technische Daten, Variante „Eckwerte“: bis zu vier Eckwerte oben, darunter die Bereiche in Spalten. */
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { mdiFlashOutline, mdiShieldCheckOutline, mdiShieldStarOutline, mdiThermometer } from '@mdi/js';
import type { Highlight, StandardModel } from '../../../domain/standardModel';

const props = defineProps<{ technical: NonNullable<StandardModel['technical']> }>();
const { t, n } = useI18n();
const ROWS = 5;
const expanded = ref(false);
const ICON: Record<Highlight['key'], string> = { protection: mdiShieldCheckOutline, sil: mdiShieldStarOutline, temperature: mdiThermometer, voltage: mdiFlashOutline };

/* ohne erkannte Eckwerte die ersten Kennwerte, damit die Fläche nie leer bleibt */
const cells = computed(() =>
  props.technical.highlights.length
    ? props.technical.highlights.map((h) => ({ key: h.key as string, label: t(`standard.technical.highlight.${h.key}`), title: h.label, value: h.value, range: h.range, icon: ICON[h.key] }))
    : props.technical.items.slice(0, 4).map((f) => ({ key: f.key, label: f.label ?? f.key, title: f.label, value: f.value, range: undefined, icon: undefined })),
);
const minus = (v: number) => n(v).replace(/^-/, '−');
/* Lage des Bereichs auf einer Skala, die −40 … 100 umfasst und bei Bedarf wächst */
function bar(r: { min: number; max: number }) {
  const lo = Math.min(-40, r.min);
  const hi = Math.max(100, r.max);
  return { left: `${((r.min - lo) / (hi - lo)) * 100}%`, right: `${((hi - r.max) / (hi - lo)) * 100}%` };
}
const hidden = computed(() => props.technical.groups.reduce((s, g) => s + Math.max(0, g.items.length - ROWS), 0));
</script>

<template>
  <div class="tk">
    <ul v-if="technical.classifications.length" class="tk__classes" :aria-label="t('standard.technical.classes')">
      <li v-for="(c, i) in technical.classifications" :key="i" :title="c.name">
        <span class="tk__system">{{ c.system }}</span>
        <span class="mono">{{ c.classId }}</span>
      </li>
    </ul>

    <div v-if="cells.length" class="tk__figures" data-test="technical-highlights">
      <div v-for="c in cells" :key="c.key" class="tk__figure" :title="c.title">
        <div class="tk__flabel">
          <svg v-if="c.icon" viewBox="0 0 24 24" aria-hidden="true"><path :d="c.icon" /></svg>
          {{ c.label }}
        </div>
        <div v-if="c.range" class="tk__fvalue">
          {{ t('standard.technical.range', { min: minus(c.range.min), max: minus(c.range.max) }) }}
          <span v-if="c.range.unit" class="tk__unit">{{ c.range.unit }}</span>
        </div>
        <div v-else class="tk__fvalue">{{ c.value }}</div>
        <div v-if="c.range" class="tk__bar" aria-hidden="true"><span :style="bar(c.range)" /></div>
      </div>
    </div>

    <div class="tk__groups">
      <section v-for="(g, gi) in technical.groups" :key="gi" class="tk__group">
        <h4>{{ g.title }}</h4>
        <dl>
          <div v-for="(f, i) in expanded ? g.items : g.items.slice(0, ROWS)" :key="i">
            <dt>{{ f.label }}</dt>
            <dd>{{ f.value }}</dd>
          </div>
        </dl>
      </section>
    </div>

    <button v-if="hidden" type="button" class="tk__more" :aria-expanded="expanded" data-test="technical-groups" @click="expanded = !expanded">
      {{ expanded ? t('standard.technical.fewer') : t('standard.technical.allValues', { n: technical.total }) }}
    </button>

    <div v-if="technical.images.length" class="tk__images">
      <img v-for="(src, i) in technical.images" :key="i" :src="src" :alt="t('standard.technical.image', { n: i + 1 })" @error="($event.target as HTMLImageElement).hidden = true" />
    </div>
  </div>
</template>

<style scoped>
.tk {
  display: flex;
  flex-direction: column;
  gap: 24px;
}
.tk__classes {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.tk__classes li {
  display: inline-flex;
  gap: 8px;
  padding: 5px 10px;
  border-radius: 4px;
  background: var(--av-primary-tint);
  font-size: 12px;
}
.tk__system {
  font-weight: 700;
}
.tk__figures {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  border-top: 1px solid var(--av-line);
  border-bottom: 1px solid var(--av-line);
  margin: 0 -32px;
}
.tk__figure {
  padding: 22px 32px;
  border-right: 1px solid var(--av-line);
  min-width: 0;
}
.tk__figure:last-child {
  border-right: 0;
}
.tk__flabel {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--av-muted);
}
.tk__flabel svg {
  width: 18px;
  height: 18px;
  fill: var(--av-link);
  flex: none;
}
.tk__fvalue {
  font-family: var(--av-font-heading);
  font-size: 30px;
  font-weight: var(--av-heading-strong);
  letter-spacing: -0.01em;
  line-height: 1.15;
  margin-top: 8px;
  overflow-wrap: anywhere;
}
.tk__unit {
  font-size: 16px;
  font-weight: 600;
  color: var(--av-muted);
}
.tk__bar {
  height: 6px;
  margin-top: 12px;
  background: var(--av-primary-tint);
  position: relative;
}
.tk__bar span {
  position: absolute;
  top: 0;
  bottom: 0;
  background: var(--av-primary);
}
.tk__groups {
  columns: 3 260px;
  column-gap: 40px;
}
.tk__group {
  break-inside: avoid;
  margin-bottom: 20px;
}
.tk__group h4 {
  margin: 0 0 4px;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: var(--av-eyebrow-tracking);
  text-transform: uppercase;
  color: var(--av-link);
}
.tk__group dl {
  margin: 0;
}
.tk__group dl > div {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding: 10px 0;
  border-bottom: 1px solid var(--av-line);
  font-size: calc(var(--av-base-size) - 1px);
}
.tk__group dl > div:last-child {
  border-bottom: 0;
}
.tk__group dt {
  color: var(--av-muted);
}
.tk__group dd {
  margin: 0;
  font-weight: 600;
  text-align: right;
  overflow-wrap: anywhere;
}
.tk__more {
  all: unset;
  cursor: pointer;
  align-self: flex-start;
  font-size: 14px;
  font-weight: 600;
  color: var(--av-link);
}
.tk__more:hover {
  color: var(--av-link-hover);
}
.tk__more:focus-visible {
  outline: 2px solid var(--av-hero);
  outline-offset: 3px;
}
.tk__images {
  display: flex;
  gap: 12px;
  overflow-x: auto;
}
.tk__images img {
  height: 120px;
  width: auto;
  max-width: 200px;
  object-fit: contain;
  background: #f7f7f8;
}
@container tile (max-width: 600px) {
  .tk__figures {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    margin: 0 -20px;
  }
  .tk__figure {
    padding: 16px 20px;
    border-bottom: 1px solid var(--av-line);
  }
  .tk__figure:nth-child(2n) {
    border-right: 0;
  }
  .tk__fvalue {
    font-size: 22px;
  }
}
</style>
