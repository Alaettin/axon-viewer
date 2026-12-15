<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import AvTag from '../ds/AvTag.vue';
import type { LangString, Reference, Submodel, SubmodelElement } from '../../domain/aasTypes';
import { childrenOf, displayValue, fileUrl, isContainer, pickLang } from '../../domain/aasHelpers';

const props = defineProps<{
  sm: Submodel;
  path: string;
  el: SubmodelElement | Submodel;
  shellIdShort: string;
  baseUrl: string;
  compact?: boolean;
}>();
const { t, locale } = useI18n();

const isSubmodel = computed(() => !props.path);
const asEl = computed(() => props.el as SubmodelElement);
const modelType = computed(() => (isSubmodel.value ? 'Submodel' : asEl.value.modelType));
const idShort = computed(() => props.el.idShort ?? (props.path.match(/\[\d+\]$/)?.[0] ?? props.path));
const crumb = computed(() => [props.shellIdShort, props.sm.idShort ?? props.sm.id, ...(props.path ? props.path.split('.') : [])].join(' / '));

const spec = computed(() => (props.el as SubmodelElement).embeddedDataSpecifications?.find((s) => s.dataSpecificationContent)?.dataSpecificationContent);

function bothLangs(list: LangString[] | undefined) {
  if (!list?.length) return null;
  const de = list.find((l) => l.language.toLowerCase().startsWith('de'))?.text;
  const en = list.find((l) => l.language.toLowerCase().startsWith('en'))?.text;
  if (de && en && de !== en) return { de, en };
  return { de: pickLang(list, locale.value) ?? list[0]!.text, en: null };
}
const names = computed(() => bothLangs(spec.value?.preferredName) ?? bothLangs(props.el.displayName) ?? bothLangs(props.el.description));

const refText = (r: Reference | undefined) => r?.keys?.map((k) => k.value).join(' / ') ?? '';

const valueText = computed(() => {
  if (isSubmodel.value) return t('expert.entries', { count: (props.sm.submodelElements ?? []).length });
  const el = asEl.value;
  if (isContainer(el)) return t('expert.entries', { count: childrenOf(el).length });
  if (el.modelType === 'MultiLanguageProperty') {
    const list = (el.value as LangString[] | undefined) ?? [];
    return list.length ? `${pickLang(list, locale.value)} (${list.map((l) => l.language).join(', ')})` : t('expert.noValue');
  }
  if (el.modelType === 'Range') return `${el.min ?? '…'} … ${el.max ?? '…'}`;
  if (el.modelType === 'ReferenceElement') return refText(el.value as Reference) || t('expert.noValue');
  return displayValue(el, locale.value) ?? t('expert.noValue');
});

const fileHref = computed(() => {
  const el = asEl.value;
  if (isSubmodel.value || el.modelType !== 'File' || typeof el.value !== 'string' || !el.value) return null;
  return fileUrl(props.baseUrl, props.sm.id, props.path, el.value);
});

const attrs = computed(() => {
  const rows: { k: string; v: string }[] = [{ k: 'modelType', v: modelType.value }];
  if (isSubmodel.value) {
    rows.push({ k: 'id', v: props.sm.id });
    if (props.sm.kind) rows.push({ k: 'kind', v: props.sm.kind });
    const a = props.sm.administration;
    if (a?.version || a?.revision) rows.push({ k: 'administration', v: [a.version && `v${a.version}`, a.revision && `rev ${a.revision}`].filter(Boolean).join(' · ') });
    rows.push({ k: 'submodelElements', v: valueText.value });
    return rows;
  }
  const el = asEl.value;
  if (el.valueType) rows.push({ k: 'valueType', v: el.valueType });
  if (el.contentType) rows.push({ k: 'contentType', v: el.contentType });
  if (el.typeValueListElement) rows.push({ k: 'typeValueListElement', v: el.typeValueListElement });
  if (el.entityType) rows.push({ k: 'entityType', v: el.entityType });
  if (el.globalAssetId) rows.push({ k: 'globalAssetId', v: el.globalAssetId });
  rows.push({ k: 'value', v: valueText.value });
  if (el.category) rows.push({ k: 'category', v: el.category });
  rows.push({ k: 'idShortPath', v: `${props.sm.idShort ?? ''}.${props.path}` });
  rows.push({ k: 'supplementalSemanticIds', v: el.supplementalSemanticIds?.length ? el.supplementalSemanticIds.map(refText).join(', ') : t('expert.noSemanticId') });
  return rows;
});

const semantic = computed(() => {
  const r = props.el.semanticId;
  const key = r?.keys?.[0];
  return key ? { type: r!.type, keyType: key.type, value: key.value } : null;
});
const qualifiers = computed(() => (isSubmodel.value ? [] : (asEl.value.qualifiers ?? [])));
const mobileRows = computed(() => {
  const rows = attrs.value.filter((a) => ['valueType', 'value', 'contentType'].includes(a.k));
  if (semantic.value) rows.push({ k: 'semanticId', v: semantic.value.value });
  const card = qualifiers.value.find((q) => /Cardinality/i.test(q.type));
  if (card?.value) rows.push({ k: t('expert.cardinality'), v: card.value });
  return rows;
});
</script>

<template>
  <!-- Desktop -->
  <section v-if="!compact" :aria-label="t('expert.details')" class="ed">
    <div class="ed__head">
      <span class="mono ed__crumb">{{ crumb }}</span>
      <div class="ed__titlerow">
        <h1 class="mono ed__title">{{ idShort }}</h1>
        <AvTag tone="blue">{{ modelType }}</AvTag>
      </div>
      <span v-if="names" class="ed__names">{{ names.de }}<template v-if="names.en"> · <i>{{ names.en }}</i></template></span>
    </div>

    <div class="ed__block">
      <span class="eyebrow">{{ t('expert.attributes') }}</span>
      <dl class="ed__dl">
        <template v-for="a in attrs" :key="a.k">
          <dt>{{ a.k }}</dt>
          <dd class="mono">
            <a v-if="a.k === 'value' && fileHref" :href="fileHref" target="_blank" rel="noopener">{{ a.v }}</a>
            <template v-else>{{ a.v }}</template>
          </dd>
        </template>
      </dl>
    </div>

    <div class="ed__cards">
      <div class="ed__card">
        <span class="eyebrow">semanticId</span>
        <template v-if="semantic">
          <span class="mono ed__small">{{ semantic.type }} · keys[0]</span>
          <span class="mono ed__strong">{{ semantic.keyType }} · {{ semantic.value }}</span>
        </template>
        <span v-else class="mono ed__small">{{ t('expert.noSemanticId') }}</span>
      </div>
      <div class="ed__card">
        <span class="eyebrow">{{ t('expert.qualifiers') }}</span>
        <template v-if="qualifiers.length">
          <div v-for="(q, i) in qualifiers" :key="i" class="ed__q">
            <span class="mono ed__strong">{{ q.type }} = {{ q.value ?? '' }}</span>
            <span class="mono ed__small">{{ [q.kind && `kind ${q.kind}`, q.valueType].filter(Boolean).join(' · ') }}</span>
          </div>
        </template>
        <span v-else class="mono ed__small">{{ t('expert.noQualifiers') }}</span>
      </div>
    </div>

    <div v-if="spec" class="ed__block">
      <span class="eyebrow">{{ t('expert.dataSpec') }}</span>
      <dl class="ed__dl">
        <template v-if="spec.preferredName?.length">
          <dt>preferredName</dt>
          <dd class="ed__text">
            <template v-for="(p, i) in spec.preferredName" :key="i"><span v-if="i"> · </span><span class="mono ed__lang">{{ p.language }}</span> {{ p.text }}</template>
          </dd>
        </template>
        <template v-if="spec.dataType">
          <dt>dataType</dt>
          <dd class="mono">{{ spec.dataType }}</dd>
        </template>
        <template v-if="spec.unit">
          <dt>unit</dt>
          <dd class="mono">{{ spec.unit }}</dd>
        </template>
        <template v-if="spec.definition?.length">
          <dt>definition</dt>
          <dd class="ed__text">{{ pickLang(spec.definition, locale) }}</dd>
        </template>
      </dl>
    </div>
  </section>

  <!-- Mobil -->
  <section v-else :aria-label="t('expert.details')" class="edm">
    <div class="edm__titlerow">
      <span class="mono edm__title">{{ idShort }}</span>
      <AvTag tone="blue">{{ modelType }}</AvTag>
    </div>
    <span v-if="names" class="edm__names">{{ names.de }}<template v-if="names.en"> · <i>{{ names.en }}</i></template></span>
    <dl class="edm__dl">
      <div v-for="a in mobileRows" :key="a.k" class="edm__row">
        <dt>{{ a.k }}</dt>
        <dd class="mono">
          <a v-if="a.k === 'value' && fileHref" :href="fileHref" target="_blank" rel="noopener">{{ a.v }}</a>
          <template v-else>{{ a.v }}</template>
        </dd>
      </div>
    </dl>
  </section>
</template>

<style scoped>
.ed {
  flex: 999 1 480px;
  min-width: 0;
  background: #ffffff;
  box-shadow: 0 2px 6px rgba(27, 29, 38, 0.07);
  padding: 28px;
  display: flex;
  flex-direction: column;
  gap: 24px;
  align-self: flex-start;
}
.ed__head {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.ed__crumb {
  font-size: 12px;
  color: #43454f;
  overflow-wrap: anywhere;
}
.ed__titlerow {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
}
.ed__title {
  font-size: 28px;
  font-weight: 700;
  letter-spacing: -0.01em;
  overflow-wrap: anywhere;
}
.ed__names {
  font-size: 16px;
  color: #43454f;
}
.ed__block {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.ed__dl {
  margin: 0;
  display: grid;
  grid-template-columns: 180px minmax(0, 1fr);
  border-top: 1px solid #e3e4e7;
  font-size: 14px;
}
.ed__dl dt {
  padding: 10px 0;
  border-bottom: 1px solid #e3e4e7;
  color: #43454f;
}
.ed__dl dd {
  margin: 0;
  padding: 10px 0;
  border-bottom: 1px solid #e3e4e7;
  font-size: 13px;
  font-weight: 600;
  word-break: break-all;
}
.ed__dl dd.ed__text {
  font-size: 14px;
  font-weight: 400;
  word-break: normal;
  line-height: 1.5;
}
.ed__lang {
  font-size: 11px;
  color: #43454f;
}
.ed__cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 16px;
}
.ed__card {
  border: 1px solid #e3e4e7;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.ed__small {
  font-size: 12px;
  color: #43454f;
}
.ed__strong {
  font-size: 13px;
  font-weight: 700;
  word-break: break-all;
}
.ed__q {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.edm {
  margin: 12px 20px 0;
  background: #ffffff;
  box-shadow: 0 2px 6px rgba(27, 29, 38, 0.07);
  padding: 18px 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.edm__titlerow {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.edm__title {
  font-size: 18px;
  font-weight: 700;
  overflow-wrap: anywhere;
}
.edm__names {
  font-size: 14px;
  color: #43454f;
}
.edm__dl {
  margin: 0;
  font-size: 13px;
  border-top: 1px solid #e3e4e7;
}
.edm__row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 9px 0;
  border-bottom: 1px solid #e3e4e7;
}
.edm__row dt {
  color: #43454f;
  flex: 0 0 auto;
}
.edm__row dd {
  margin: 0;
  font-weight: 600;
  text-align: right;
  word-break: break-all;
}
</style>
