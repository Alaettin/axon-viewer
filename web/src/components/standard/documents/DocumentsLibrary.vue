<script setup lang="ts">
/** Dokumentation, Variante „Bibliothek“: Vorschaukarten, Filter nach Dokumentklasse. */
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { mdiDownload } from '@mdi/js';
import DocKind from './DocKind.vue';
import DocLangs from './DocLangs.vue';
import { classesOf, classKey, languagesOf } from './docs';
import type { StandardModel } from '../../../domain/standardModel';

const props = defineProps<{ documents: NonNullable<StandardModel['documents']> }>();
const { t } = useI18n();
const LIMIT = 7;
const active = ref<string | null>(null);
const expanded = ref(false);
const failed = ref(new Set<number>());
const classes = computed(() => classesOf(props.documents.items, t('standard.documents.other')));
const filtered = computed(() => props.documents.items.map((d, i) => ({ d, i })).filter(({ d }) => active.value === null || classKey(d) === active.value));
const shown = computed(() => (expanded.value ? filtered.value : filtered.value.slice(0, LIMIT)));
const title = (i: number) => props.documents.items[i]!.title ?? t('standard.documents.untitled', { n: i + 1 });
</script>

<template>
  <div class="dlib">
    <div v-if="classes.length > 1" class="av-chips" role="group" :aria-label="t('standard.documents.filter')">
      <button type="button" :aria-pressed="active === null" @click="active = null">{{ t('standard.documents.all') }} {{ documents.items.length }}</button>
      <button v-for="c in classes" :key="c.key" type="button" :aria-pressed="active === c.key" @click="active = c.key">{{ c.name }} {{ c.entries.length }}</button>
    </div>

    <ul class="dlib__grid">
      <li v-for="{ d, i } in shown" :key="i" class="dlib__card" data-test="document">
        <div class="dlib__preview">
          <img v-if="d.preview && !failed.has(i)" :src="d.preview" alt="" @error="failed.add(i)" />
          <span v-else class="dlib__page" aria-hidden="true"><span /><span /><span /><span /></span>
          <DocKind class="dlib__kind" :kind="d.kind" />
        </div>
        <div class="dlib__body">
          <span v-if="d.className" class="dlib__class">{{ d.className }}</span>
          <span class="dlib__title">{{ title(i) }}</span>
          <span class="dlib__meta">{{ [d.version && t('standard.documents.version', { v: d.version }), d.date].filter(Boolean).join(' · ') || t('standard.documents.noVersion') }}</span>
          <DocLangs :langs="languagesOf(d)" />
          <div class="dlib__actions">
            <template v-if="d.href">
              <a class="av-pill is-primary dlib__open" :href="d.href" target="_blank" rel="noopener">{{ t('standard.documents.open') }}</a>
              <a class="av-pill is-ghost is-icon" :href="d.href" download :aria-label="t('standard.documents.download', { title: title(i) })" :title="t('standard.documents.download', { title: title(i) })">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiDownload" /></svg>
              </a>
            </template>
            <span v-else class="dlib__meta">{{ t('standard.documents.noFile') }}</span>
          </div>
        </div>
      </li>
      <li v-if="!expanded && filtered.length > LIMIT" class="dlib__rest">
        <button type="button" class="more-link" @click="expanded = true">{{ t('standard.documents.moreN', { n: filtered.length - LIMIT }) }} →</button>
      </li>
    </ul>
    <button v-if="expanded && filtered.length > LIMIT" type="button" class="more-link dlib__less" @click="expanded = false">{{ t('standard.documents.less') }}</button>
  </div>
</template>

<style scoped>
.dlib {
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.dlib__grid {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 20px;
}
.dlib__card {
  border: 1px solid var(--av-line);
  display: flex;
  flex-direction: column;
  min-width: 0;
  transition: box-shadow 200ms var(--av-ease);
}
.dlib__card:hover {
  box-shadow: 0 8px 24px rgba(27, 29, 38, 0.1);
}
.dlib__preview {
  height: 180px;
  background: #f7f7f8;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  padding: 16px;
  box-sizing: border-box;
}
.dlib__preview img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  box-shadow: 0 2px 6px rgba(27, 29, 38, 0.1);
}
.dlib__page {
  width: 96px;
  height: 132px;
  background: #ffffff;
  box-shadow: 0 2px 6px rgba(27, 29, 38, 0.1);
  padding: 12px;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.dlib__page span {
  height: 4px;
  background: var(--av-line);
}
.dlib__page span:first-child {
  height: 6px;
  width: 60%;
  background: var(--av-primary);
}
.dlib__kind {
  position: absolute;
  left: 12px;
  top: 12px;
}
.dlib__body {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex: 1;
}
.dlib__class {
  font-size: 12px;
  color: var(--av-muted);
}
.dlib__title {
  font-weight: 700;
  font-size: 16px;
  line-height: 1.35;
  overflow-wrap: anywhere;
}
.dlib__meta {
  font-size: 13px;
  color: var(--av-muted);
}
.dlib__actions {
  display: flex;
  gap: 8px;
  margin-top: auto;
  padding-top: 12px;
}
.dlib__open {
  flex: 1;
}
.dlib__rest {
  border: 1px dashed var(--av-line-strong);
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 200px;
}
.dlib__rest button,
.dlib__less {
  all: unset;
  cursor: pointer;
  color: var(--av-link);
  font-weight: 600;
}
.dlib__less {
  align-self: flex-start;
}
@container tile (max-width: 600px) {
  .dlib__grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }
  .dlib__preview {
    height: 130px;
  }
}
</style>
