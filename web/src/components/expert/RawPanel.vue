<script setup lang="ts">
/**
 * Rohdaten. JSON ist die echte Antwort der Instanz (Element einzeln abgerufen, Teilmodell aus dem
 * Laden der Seite). $value, $metadata und $path bietet Axon Core nicht an; sie werden lokal
 * abgeleitet und so gekennzeichnet.
 */
import { computed, ref } from 'vue';
import { useQuery } from '@tanstack/vue-query';
import { base64Url } from '@axon-viewer/shared';
import { useI18n } from 'vue-i18n';
import AvButton from '../ds/AvButton.vue';
import type { AasApi, RawResponse } from '../../api/aasApi';
import type { Submodel, SubmodelElement } from '../../domain/aasTypes';
import { metadataOf, pathsOf, submodelValueOnly, valueOnly } from '../../domain/expertModel';
import { formatBytes, jsonLines } from '../../domain/jsonLines';
import { notify } from '../../composables/useNotify';

const props = defineProps<{
  api: AasApi;
  sm: Submodel;
  smRaw?: RawResponse<Submodel>;
  path: string;
  el: SubmodelElement | Submodel;
  compact?: boolean;
}>();
const { t, locale } = useI18n();

type Tab = 'json' | 'value' | 'metadata' | 'path';
const tab = ref<Tab>('json');
const TABS: { key: Tab; label: string; suffix: string }[] = [
  { key: 'json', label: 'JSON', suffix: '' },
  { key: 'value', label: '$value', suffix: '/$value' },
  { key: 'metadata', label: '$metadata', suffix: '/$metadata' },
  { key: 'path', label: '$path', suffix: '/$path' },
];

const elementQuery = useQuery({
  queryKey: computed(() => ['element', props.api.baseUrl, props.sm.id, props.path]),
  queryFn: ({ signal }) => props.api.element(props.sm.id, props.path, signal),
  enabled: computed(() => !!props.path),
  retry: false,
});

/** Antwort, aus der das JSON stammt: Element-Abruf oder Teilmodell */
const response = computed<RawResponse<unknown> | undefined>(() => (props.path ? elementQuery.data.value : props.smRaw));
const requestPath = computed(() => (props.path ? props.api.elementPath(props.sm.id, props.path) : props.api.submodelPath(props.sm.id)));
const fullUrl = computed(() => `${props.api.baseUrl}${requestPath.value}`);
const smB64 = computed(() => base64Url(props.sm.id));

const shown = computed(() => {
  switch (tab.value) {
    case 'value':
      return props.path ? valueOnly(props.el as SubmodelElement) : submodelValueOnly(props.sm);
    case 'metadata':
      return metadataOf(props.el);
    case 'path':
      return pathsOf(props.el, props.path);
    default:
      // Bis die Einzelantwort da ist, das Element aus dem geladenen Teilmodell
      return response.value?.data ?? props.el;
  }
});
const rendered = computed(() => jsonLines(shown.value));
const fromLocal = computed(() => tab.value === 'json' && props.path && !elementQuery.data.value);

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    notify(t('common.copied'));
  } catch {
    notify(text.slice(0, 200));
  }
}
const copyJson = () => copy(JSON.stringify(shown.value, null, 2));
const copyCurl = () => copy(`curl -H "Accept: application/json" "${fullUrl.value}"`);
</script>

<template>
  <section :aria-label="t('expert.raw')" class="raw" :class="{ 'is-compact': compact }">
    <div v-if="!compact" role="tablist" :aria-label="t('expert.serialization')" class="raw__tabs">
      <button
        v-for="tb in TABS"
        :key="tb.key"
        role="tab"
        type="button"
        class="raw__tab"
        :aria-selected="tab === tb.key"
        @click="tab = tb.key"
      >
        {{ tb.label }}
      </button>
    </div>
    <div class="raw__body">
      <div v-if="compact" class="raw__mhead">
        <span class="eyebrow raw__eyebrow">JSON<template v-if="response"> · {{ response.status }} OK</template></span>
        <span v-if="response" class="mono raw__mms">{{ response.ms }} ms</span>
      </div>
      <div class="mono raw__req">
        <span class="raw__verb">GET</span>
        <template v-if="compact"> /submodels/{id}{{ path ? `/submodel-elements/${path}` : '' }}</template>
        <template v-else>
          /submodels/<span class="raw__hl">{{ smB64 }}</span><template v-if="path">/submodel-elements/<span class="raw__hl">{{ encodeURIComponent(path) }}</span></template>{{ TABS.find((x) => x.key === tab)!.suffix }}
        </template>
      </div>
      <div v-if="!compact" class="mono raw__meta">
        <template v-if="tab !== 'json'">
          <span class="raw__derived">{{ t('expert.derived') }}</span>
        </template>
        <template v-else-if="response">
          <span class="raw__ok">{{ response.status }} OK</span>
          <span>{{ response.contentType.split(';')[0] }}</span>
          <span>{{ formatBytes(response.bytes, locale) }}</span>
          <span>{{ response.ms }} ms</span>
        </template>
        <template v-else-if="elementQuery.isError.value">
          <span class="raw__err">{{ (elementQuery.error.value as Error).message }}</span>
        </template>
        <template v-else>
          <span>{{ t('common.loading') }}</span>
        </template>
      </div>
      <div class="mono raw__code" :class="{ 'is-local': fromLocal }" tabindex="0" role="region" aria-label="JSON" data-test="raw-code">
        <div v-for="(l, i) in rendered.lines" :key="i" class="raw__line">{{ l.indent }}<span class="raw__key">{{ l.key }}</span><span :class="l.isString ? 'raw__str' : 'raw__other'">{{ l.value }}</span></div>
        <div v-if="rendered.truncated" class="raw__line raw__other">… +{{ rendered.truncated }}</div>
      </div>
      <div v-if="!compact" class="raw__actions">
        <AvButton variant="inverse" size="sm" @click="copyJson">{{ t('expert.copyJson') }}</AvButton>
        <AvButton variant="ghost" size="sm" @click="copyCurl">{{ t('expert.copyCurl') }}</AvButton>
      </div>
    </div>
  </section>
</template>

<style scoped>
.raw {
  flex: 1 1 400px;
  max-width: 480px;
  min-width: 0;
  background: #1b1d26;
  color: #ffffff;
  display: flex;
  flex-direction: column;
  align-self: flex-start;
  position: sticky;
  top: 88px;
  max-height: calc(100vh - 104px);
}
.raw__tabs {
  display: flex;
  border-bottom: 1px solid rgba(255, 255, 255, 0.14);
  padding: 0 12px;
}
.raw__tab {
  all: unset;
  cursor: pointer;
  padding: 14px 12px 12px;
  font-size: 13px;
  font-weight: 600;
  color: #9a9ca6;
  border-bottom: 2px solid transparent;
  font-family: var(--av-font);
}
.raw__tab[aria-selected='true'] {
  color: #ffffff;
  border-bottom-color: #00a587;
}
.raw__tab:focus-visible {
  outline: 2px solid #8fb6ec;
  outline-offset: -2px;
}
.raw__body {
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  flex: 1 1 auto;
  min-height: 0;
}
.raw__req {
  font-size: 12px;
  line-height: 1.55;
  word-break: break-all;
  color: #c4c6cf;
}
.raw__verb,
.raw__ok {
  color: #5fd3bb;
  font-weight: 700;
}
.raw__hl {
  color: #ffffff;
}
.raw__meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;
  font-size: 12px;
  color: #c4c6cf;
}
.raw__derived {
  color: #f9b98f;
}
.raw__err {
  color: #f29a9a;
}
.raw__code {
  background: #101219;
  padding: 16px;
  font-size: 12px;
  line-height: 1.6;
  overflow: auto;
  flex: 1 1 auto;
  min-height: 120px;
}
.raw__code:focus-visible {
  outline: 2px solid #8fb6ec;
  outline-offset: -2px;
}
.raw__code.is-local {
  opacity: 0.75;
}
.raw__line {
  white-space: pre;
}
.raw__key {
  color: #8fb6ec;
}
.raw__str {
  color: #ffffff;
}
.raw__other {
  color: #c4c6cf;
}
.raw__actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.raw.is-compact {
  position: static;
  max-width: none;
  max-height: none;
  margin: 12px 20px 0;
}
.raw.is-compact .raw__body {
  padding: 16px;
  gap: 10px;
}
.raw__mhead {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.raw__eyebrow {
  color: #5fd3bb;
}
.raw__mms {
  font-size: 11px;
  color: #c4c6cf;
}
.raw.is-compact .raw__req {
  font-size: 11px;
  line-height: 1.5;
}
.raw.is-compact .raw__code {
  padding: 12px;
  font-size: 11px;
  max-height: 480px;
}
</style>
