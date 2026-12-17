<script setup lang="ts">
/** Dokumentation, Variante „Nach Klassen“: Dokumente je VDI-2770-Klasse, Sprachfassung je Dokument wählbar. */
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { mdiOpenInNew } from '@mdi/js';
import DocKind from './DocKind.vue';
import { classesOf, languagesOf } from './docs';
import type { DocumentItem, StandardModel } from '../../../domain/standardModel';

const props = defineProps<{ documents: NonNullable<StandardModel['documents']> }>();
const { t, locale } = useI18n();
const classes = computed(() => classesOf(props.documents.items, t('standard.documents.other')));
const picked = ref<Record<number, string>>({});
const title = (i: number) => props.documents.items[i]!.title ?? t('standard.documents.untitled', { n: i + 1 });
/* Vorauswahl: Sprache der Oberfläche, sonst die erste Fassung */
const lang = (d: DocumentItem, i: number) => picked.value[i] ?? d.files?.find((f) => f.language === locale.value.toUpperCase())?.language ?? d.files?.[0]?.language;
const hrefOf = (d: DocumentItem, i: number) => (d.files ? (d.files.find((f) => f.language === lang(d, i))?.href ?? d.href) : d.href);
function meta(d: DocumentItem) {
  const langs = languagesOf(d);
  return [
    d.version && t('standard.documents.version', { v: d.version }),
    d.date,
    d.files ? t('standard.documents.languageVersions', { n: d.files.length }) : langs.join(', '),
  ]
    .filter(Boolean)
    .join(' · ');
}
</script>

<template>
  <div class="dgr">
    <section v-for="c in classes" :key="c.key" class="dgr__class">
      <h4 v-if="c.key || classes.length > 1">{{ c.id && c.name !== c.id ? `${c.id} · ${c.name}` : c.name }}</h4>
      <div v-for="{ d, i } in c.entries" :key="i" class="dgr__row" data-test="document">
        <DocKind :kind="d.kind" size="sheet" />
        <div class="dgr__text">
          <span class="dgr__title">{{ title(i) }}</span>
          <span v-if="d.subtitle" class="dgr__sub">{{ d.subtitle }}</span>
          <span class="dgr__meta">{{ meta(d) }}</span>
        </div>
        <div v-if="d.files" class="dgr__langs" role="group" :aria-label="t('standard.documents.language')">
          <button v-for="f in d.files" :key="f.language" type="button" :aria-pressed="lang(d, i) === f.language" @click="picked = { ...picked, [i]: f.language }">{{ f.language }}</button>
        </div>
        <a v-if="hrefOf(d, i)" class="av-pill is-primary" :href="hrefOf(d, i)!" target="_blank" rel="noopener" :aria-label="t('standard.documents.download', { title: title(i) })">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiOpenInNew" /></svg>{{ t('standard.documents.open') }}
        </a>
        <span v-else class="dgr__meta">{{ t('standard.documents.noFile') }}</span>
      </div>
    </section>
  </div>
</template>

<style scoped>
.dgr {
  margin: 0 -32px;
  border-top: 1px solid var(--av-line);
}
.dgr__class h4 {
  margin: 0;
  padding: 10px 32px;
  background: #f7f7f8;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: var(--av-eyebrow-tracking);
  text-transform: uppercase;
  color: var(--av-link);
}
.dgr__row {
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 16px 32px;
  border-bottom: 1px solid var(--av-line);
}
.dgr__class:last-child .dgr__row:last-child {
  border-bottom: 0;
}
.dgr__text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.dgr__title {
  font-weight: 700;
  font-size: 17px;
  overflow-wrap: anywhere;
}
.dgr__sub {
  font-size: 14px;
}
.dgr__meta {
  font-size: 13px;
  color: var(--av-muted);
}
.dgr__langs {
  display: flex;
  border: 1px solid var(--av-line-strong);
}
.dgr__langs button {
  all: unset;
  cursor: pointer;
  height: 36px;
  width: 44px;
  text-align: center;
  font-size: 13px;
  font-weight: 700;
}
.dgr__langs button[aria-pressed='true'] {
  background: var(--av-text);
  color: #ffffff;
}
.dgr__langs button:focus-visible {
  outline: 2px solid var(--av-hero);
  outline-offset: -2px;
}
@container tile (max-width: 600px) {
  .dgr {
    margin: 0 -20px;
  }
  .dgr__class h4 {
    padding: 10px 20px;
  }
  .dgr__row {
    flex-wrap: wrap;
    padding: 14px 20px;
    gap: 12px;
  }
  .dgr__text {
    flex: 1 1 calc(100% - 64px);
  }
}
</style>
