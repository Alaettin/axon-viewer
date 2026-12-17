<script setup lang="ts">
/** Dokumentation, Variante „Hauptdokument“: das wichtigste Dokument groß, die übrigen als kompakte Liste. */
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { mdiDownload } from '@mdi/js';
import DocKind from './DocKind.vue';
import DocLangs from './DocLangs.vue';
import { languagesOf } from './docs';
import type { DocumentItem, StandardModel } from '../../../domain/standardModel';

const props = defineProps<{ documents: NonNullable<StandardModel['documents']> }>();
const { t } = useI18n();
const failed = ref(false);
const entries = computed(() => props.documents.items.map((d, i) => ({ d, i })));
/* Hauptdokument: Betriebsanleitung (VDI 2770 Klasse 03), sonst das erste mit Vorschau, sonst das erste */
const main = computed(() => entries.value.find(({ d }) => d.classId?.startsWith('03')) ?? entries.value.find(({ d }) => d.preview) ?? entries.value[0]);
const rest = computed(() => entries.value.filter((e) => e !== main.value));
const title = (d: DocumentItem, i: number) => d.title ?? t('standard.documents.untitled', { n: i + 1 });
</script>

<template>
  <div v-if="main" class="dft">
    <div class="dft__main" data-test="document">
      <div class="dft__preview">
        <img v-if="main.d.preview && !failed" :src="main.d.preview" alt="" @error="failed = true" />
        <DocKind v-else :kind="main.d.kind" size="sheet" />
      </div>
      <div class="dft__info">
        <span v-if="main.d.className" class="eyebrow">{{ main.d.className }}</span>
        <h4 class="dft__title">{{ title(main.d, main.i) }}</h4>
        <span class="dft__meta">{{ [main.d.kind, main.d.version && t('standard.documents.version', { v: main.d.version }), main.d.date].filter(Boolean).join(' · ') }}</span>
        <DocLangs :langs="languagesOf(main.d)" />
        <div v-if="main.d.href" class="dft__actions">
          <a class="av-pill is-primary" :href="main.d.href" target="_blank" rel="noopener">{{ t('standard.documents.openDocument') }}</a>
          <a class="av-pill is-ghost" :href="main.d.href" download>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiDownload" /></svg>{{ t('standard.documents.downloadShort') }}
          </a>
        </div>
      </div>
    </div>
    <div v-if="rest.length" class="dft__rest">
      <span class="dft__rest-head">{{ t('standard.documents.further') }}</span>
      <component :is="d.href ? 'a' : 'div'" v-for="{ d, i } in rest" :key="i" class="dft__item" :href="d.href ?? undefined" target="_blank" rel="noopener" data-test="document">
        <DocKind :kind="d.kind" />
        <span class="dft__item-title">{{ title(d, i) }}</span>
        <span class="dft__item-meta">{{ languagesOf(d).join(', ') || d.version }}</span>
      </component>
    </div>
  </div>
</template>

<style scoped>
.dft {
  display: flex;
  margin: 0 -32px;
  border-top: 1px solid var(--av-line);
}
.dft__main {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  gap: 28px;
  padding: 28px 32px;
}
.dft__preview {
  flex: none;
  width: 200px;
  height: 270px;
  background: #f7f7f8;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  box-sizing: border-box;
}
.dft__preview img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  box-shadow: 0 4px 12px rgba(27, 29, 38, 0.12);
}
.dft__info {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.dft__title {
  margin: 0;
  font-family: var(--av-font-heading);
  font-size: 28px;
  font-weight: var(--av-heading-strong);
  line-height: 1.2;
  overflow-wrap: anywhere;
}
.dft__meta {
  font-size: 15px;
  color: var(--av-muted);
}
.dft__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: auto;
  padding-top: 8px;
}
.dft__rest {
  flex: 0 0 360px;
  border-left: 1px solid var(--av-line);
  padding: 20px 0;
  display: flex;
  flex-direction: column;
}
.dft__rest-head {
  padding: 0 24px 10px;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: var(--av-eyebrow-tracking);
  text-transform: uppercase;
  color: var(--av-muted);
}
.dft__item {
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 12px 24px;
  border-top: 1px solid var(--av-line);
  text-decoration: none;
  color: var(--av-text);
}
a.dft__item:hover {
  background: var(--av-primary-tint);
  color: var(--av-text);
}
.dft__item-title {
  flex: 1;
  min-width: 0;
  font-weight: 600;
  font-size: 15px;
  overflow-wrap: anywhere;
}
.dft__item-meta {
  font-size: 13px;
  color: var(--av-muted);
}
@container tile (max-width: 800px) {
  .dft {
    flex-direction: column;
  }
  .dft__rest {
    flex: none;
    border-left: 0;
    border-top: 1px solid var(--av-line);
  }
}
@container tile (max-width: 600px) {
  .dft {
    margin: 0 -20px;
  }
  .dft__main {
    padding: 20px;
    gap: 16px;
  }
  .dft__preview {
    width: 110px;
    height: 150px;
    padding: 10px;
  }
  .dft__title {
    font-size: 20px;
  }
  .dft__item {
    padding: 12px 20px;
  }
}
</style>
