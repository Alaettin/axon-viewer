<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { mdiDownload } from '@mdi/js';
import TileHead from './TileHead.vue';
import AllData from './AllData.vue';
import icon from '../../assets/ds/icons/documentation.svg';
import type { DocumentItem, StandardModel } from '../../domain/standardModel';
import { useIsMobile } from '../../composables/useIsMobile';

/** Dokumente nach VDI-2770-Klasse, mit Vorschau, Sprachen, Version und Datum. */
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
const limit = computed(() => (mobile.value ? 3 : 4));
const shown = computed(() => (expanded.value ? filtered.value : filtered.value.slice(0, limit.value)));
const title = (d: DocumentItem, i: number) => d.title ?? t('standard.documents.untitled', { n: i + 1 });
const meta = (d: DocumentItem) => [d.className, d.version && t('standard.documents.version', { v: d.version }), d.date, d.languages].filter(Boolean).join(' · ');
</script>

<template>
  <article id="dokumente" class="tile docs">
    <TileHead :icon="icon" tone="violet" :title="t('standard.documents.title')" :sub="t('standard.documents.sub')" />

    <div v-if="classes.length > 1" class="docs__filter" role="group" :aria-label="t('standard.documents.filter')">
      <button type="button" class="docs__chip" :aria-pressed="active === null" @click="active = null">
        {{ t('standard.documents.all') }} <span>{{ documents.items.length }}</span>
      </button>
      <button v-for="c in classes" :key="c.key" type="button" class="docs__chip" :aria-pressed="active === c.key" @click="active = c.key">
        {{ c.label }} <span>{{ c.count }}</span>
      </button>
    </div>

    <ul class="docs__list">
      <li v-for="{ d, i } in shown" :key="i" class="docs__row">
        <span class="docs__thumb">
          <img v-if="d.preview && !failedPreview.has(i)" :src="d.preview" alt="" @error="failedPreview.add(i)" />
          <span v-else class="mono docs__kind">{{ d.kind }}</span>
        </span>
        <span class="docs__text">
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
    </ul>

    <button v-if="filtered.length > limit" type="button" class="more-link docs__more" @click="expanded = !expanded">
      {{ expanded ? t('standard.documents.less') : t('standard.documents.more', { count: filtered.length }) }}
    </button>

    <AllData :nodes="documents.tree" />
  </article>
</template>

<style scoped>
.docs {
  padding: 32px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}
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
}
.docs__row {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 14px 0;
  border-top: 1px solid var(--av-line);
}
.docs__row:last-child {
  border-bottom: 1px solid var(--av-line);
}
.docs__thumb {
  flex: 0 0 48px;
  height: 60px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--av-hero-tint);
  overflow: hidden;
}
.docs__thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.docs__kind {
  font-size: 11px;
  font-weight: 600;
  color: var(--av-hero);
}
.docs__text {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.docs__title {
  font-size: calc(var(--av-base-size) - 1px);
  font-weight: 600;
  color: var(--av-text);
  text-decoration: none;
  overflow-wrap: anywhere;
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
@media (max-width: 759px) {
  .docs {
    padding: 22px 20px;
    gap: 14px;
  }
  .docs__row {
    gap: 12px;
    padding: 10px 0;
  }
  .docs__thumb {
    flex-basis: 40px;
    height: 50px;
  }
}
</style>
