<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { mdiDownload } from '@mdi/js';
import TileShell from './TileShell.vue';
import AllData from './AllData.vue';
import icon from '../../assets/ds/icons/documentation.svg';
import type { DocumentItem, StandardModel } from '../../domain/standardModel';
import { useIsMobile } from '../../composables/useIsMobile';

/** Dokumente nach VDI-2770-Klasse, mit Vorschau, Sprachen, Version und Datum. */
defineOptions({ inheritAttrs: false });
const props = defineProps<{ documents: NonNullable<StandardModel['documents']> }>();
const { t } = useI18n();
const mobile = useIsMobile();
const expanded = ref(false);
const active = ref<string | null>(null);
const failedPreview = ref(new Set<number>());

const classKey = (d: DocumentItem) => d.className ?? d.classId ?? '';
const classes = computed(() => {
  const seen = new Map<string, { key: string; label: string; count: number }>();
  for (const d of props.documents.items) {
    const key = classKey(d);
    const entry = seen.get(key) ?? { key, label: key ? (d.classId && d.className ? `${d.classId} ${d.className}` : key) : t('standard.documents.other'), count: 0 };
    entry.count++;
    seen.set(key, entry);
  }
  return [...seen.values()].sort((a, b) => a.label.localeCompare(b.label));
});
const filtered = computed(() => props.documents.items.map((d, i) => ({ d, i })).filter(({ d }) => active.value === null || classKey(d) === active.value));
const limit = computed(() => (mobile.value ? 3 : 8));
const shown = computed(() => (expanded.value ? filtered.value : filtered.value.slice(0, limit.value)));
const title = (d: DocumentItem, i: number) => d.title ?? t('standard.documents.untitled', { n: i + 1 });
const meta = (d: DocumentItem) => [d.className, d.version && t('standard.documents.version', { v: d.version }), d.date, d.languages].filter(Boolean).join(' · ');
</script>

<template>
  <TileShell
    id="dokumente"
    v-bind="$attrs"
    class="docs"
    special
    :icon="icon"
    tone="violet"
    :title="t('standard.documents.title')"
    :sub="t('standard.documents.sub')"
    :summary="t('standard.tile.documents', documents.total)"
  >
    <template #default="{ visible }">
      <div v-if="classes.length > 1" class="docs__filter" role="group" :aria-label="t('standard.documents.filter')">
        <button type="button" class="docs__chip" :aria-pressed="active === null" @click="active = null">
          {{ t('standard.documents.all') }} <span>{{ documents.items.length }}</span>
        </button>
        <button v-for="c in classes" :key="c.key" type="button" class="docs__chip" :aria-pressed="active === c.key" @click="active = c.key">
          {{ c.label }} <span>{{ c.count }}</span>
        </button>
      </div>

      <TransitionGroup tag="ul" name="docs" class="docs__list stagger" :class="{ 'is-live': visible }">
        <li v-for="{ d, i } in shown" :key="i" class="docs__card">
          <span class="docs__thumb">
            <img v-if="d.preview && !failedPreview.has(i)" :src="d.preview" alt="" @error="failedPreview.add(i)" />
            <span v-else class="mono docs__kind">{{ d.kind }}</span>
          </span>
          <span class="docs__text">
            <span v-if="d.className" class="docs__class">{{ d.className }}</span>
            <a v-if="d.href" class="docs__title" :href="d.href" target="_blank" rel="noopener">{{ title(d, i) }}</a>
            <span v-else class="docs__title">{{ title(d, i) }}</span>
            <span v-if="d.subtitle && !mobile" class="docs__sub">{{ d.subtitle }}</span>
            <span class="docs__meta">{{ d.href ? meta(d) : [meta(d), t('standard.documents.noFile')].filter(Boolean).join(' · ') }}</span>
          </span>
          <a
            v-if="d.href"
            class="docs__dl"
            :href="d.href"
            target="_blank"
            rel="noopener"
            :aria-label="t('standard.documents.download', { title: title(d, i) })"
            :title="t('standard.documents.download', { title: title(d, i) })"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiDownload" /></svg>
          </a>
        </li>
      </TransitionGroup>

      <button v-if="filtered.length > limit" type="button" class="more-link docs__more" @click="expanded = !expanded">
        {{ expanded ? t('standard.documents.less') : t('standard.documents.more', { count: filtered.length }) }}
      </button>

      <AllData :nodes="documents.tree" />
    </template>
  </TileShell>
</template>

<style scoped>
.docs__filter {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.docs__chip {
  all: unset;
  cursor: pointer;
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 32px;
  padding: 4px 12px;
  border-radius: 999px;
  border: 1px solid var(--av-line-strong);
  font-size: 13px;
  font-weight: 500;
  color: var(--av-text);
  transition:
    background 200ms var(--av-ease),
    border-color 200ms var(--av-ease),
    color 200ms var(--av-ease);
}
.docs__chip:hover {
  border-color: var(--av-hero);
}
.docs__chip span {
  color: var(--av-muted);
  font-weight: 400;
}
.docs__chip[aria-pressed='true'] {
  background: var(--av-hero);
  border-color: var(--av-hero);
  color: var(--av-on-hero);
}
.docs__chip[aria-pressed='true'] span {
  color: inherit;
  opacity: 0.85;
}
.docs__chip:focus-visible,
.docs__more:focus-visible,
.docs__dl:focus-visible {
  outline: 2px solid var(--av-hero);
  outline-offset: 2px;
}
.docs__list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr));
  gap: 16px;
}
.docs__card {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 16px;
  padding: 16px;
  border: 1px solid var(--av-line);
  border-radius: var(--av-card-radius);
  background: #ffffff;
  transition:
    border-color 200ms var(--av-ease),
    box-shadow 200ms var(--av-ease),
    translate 200ms var(--av-ease);
}
.docs__card:hover {
  border-color: var(--av-line-strong);
  box-shadow: 0 8px 24px rgba(27, 29, 38, 0.08);
}
.docs__thumb {
  flex: 0 0 56px;
  height: 72px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--av-hero-tint);
  overflow: hidden;
  border-radius: 2px;
}
.docs__thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.docs__kind {
  font-size: 11px;
  font-weight: 700;
  color: var(--av-hero);
}
.docs__text {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.docs__class {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: var(--av-eyebrow-tracking);
  text-transform: uppercase;
  color: var(--av-link);
}
.docs__title {
  font-size: calc(var(--av-base-size) - 1px);
  font-weight: 600;
  color: var(--av-text);
  text-decoration: none;
  overflow-wrap: anywhere;
}
a.docs__title::after {
  /* ganze Karte klickbar */
  content: '';
  position: absolute;
  inset: 0;
}
a.docs__title:hover {
  color: var(--av-text);
  text-decoration: underline;
  text-underline-offset: 3px;
}
.docs__sub {
  font-size: calc(var(--av-base-size) - 3px);
  color: var(--av-muted);
}
.docs__meta {
  font-size: 12px;
  color: var(--av-muted);
}
.docs__dl {
  position: relative;
  z-index: 1;
  flex: 0 0 auto;
  width: 40px;
  height: 40px;
  border-radius: 999px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--av-link);
  transition: background 160ms var(--av-ease);
}
.docs__dl:hover {
  background: var(--av-primary-tint);
  color: var(--av-link-hover);
}
.docs__dl svg {
  width: 22px;
  height: 22px;
  fill: currentColor;
}
.docs__more {
  all: unset;
  cursor: pointer;
  align-self: flex-start;
  color: var(--av-link);
  font-size: 15px;
  font-weight: 600;
}
/* Filtern: Karten blenden weich aus und ein */
.docs-enter-from,
.docs-leave-to {
  opacity: 0;
  scale: 0.97;
}
.docs-enter-active,
.docs-leave-active {
  transition:
    opacity 220ms var(--av-ease),
    scale 220ms var(--av-ease);
}
.docs-leave-active {
  position: absolute;
  visibility: hidden;
}
.docs-move {
  transition: transform 300ms var(--av-ease);
}
@media (max-width: 759px) {
  .docs__card {
    gap: 12px;
    padding: 12px;
  }
  .docs__thumb {
    flex-basis: 44px;
    height: 56px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .docs-enter-active,
  .docs-leave-active,
  .docs-move {
    transition: none;
  }
}
</style>
