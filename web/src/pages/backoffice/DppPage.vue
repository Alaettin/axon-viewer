<script setup lang="ts">
/**
 * Backoffice „DPP“: woher die Metadaten des Passes kommen (Teilmodell des Assets oder hier für alle Assets),
 * die Angaben selbst und welche Teilmodelle zum Pass gehören (contentSpecificationIds).
 */
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { mdiClose } from '@mdi/js';
import { DPP_SEMANTIC_ID, DPP_SOURCES, KNOWN_DPP_CONTENT, resolveIdDomain } from '@axon-viewer/shared';
import BoPageHead from '../../components/backoffice/BoPageHead.vue';
import AvButton from '../../components/ds/AvButton.vue';
import AvInput from '../../components/ds/AvInput.vue';
import { useAdminStore } from '../../di/inject';
import { usePreviewAsset } from '../../composables/usePreviewAsset';
import { dppFromConfig } from '../../domain/dppModel';

const { t } = useI18n();
const admin = useAdminStore();
const draft = computed(() => admin.draft.value!);
const dpp = computed(() => draft.value.dpp);
const here = computed(() => dpp.value.source === 'backoffice');

/* Beispielwerte für die automatischen Angaben: Test-Asset, sonst das Beispiel-Asset */
const preview = usePreviewAsset();
onMounted(() => {
  if (draft.value.server.testItemId.trim()) void preview.useSource('test');
});
const example = computed(() => {
  if (!preview.itemId.value) return null;
  const origin = typeof location === 'undefined' ? '' : location.origin;
  return dppFromConfig(dpp.value, preview.shell.value, preview.itemId.value, resolveIdDomain(draft.value.server.idDomain, origin));
});
const autoFields = computed(() => {
  const e = example.value;
  return [
    { key: 'passportId', tech: 'digitalProductPassportId', value: e?.passportId ?? '' },
    { key: 'productId', tech: 'uniqueProductIdentifier', value: e?.productId ?? '' },
    { key: 'granularity', tech: 'granularity', value: e?.granularity ? `${t(`dpp.granularity.${e.granularity}`)} (${e.granularity})` : '' },
  ];
});

/* Inhalte des Passes */
const custom = computed(() => dpp.value.contentSpecificationIds.filter((id) => !KNOWN_DPP_CONTENT.some((s) => s.id === id)));
function toggle(id: string, on: boolean) {
  const list = dpp.value.contentSpecificationIds;
  if (on && !list.includes(id)) list.push(id);
  if (!on) dpp.value.contentSpecificationIds = list.filter((x) => x !== id);
}
const newId = ref('');
function addCustom() {
  const id = newId.value.trim();
  if (!id || dpp.value.contentSpecificationIds.includes(id) || dpp.value.contentSpecificationIds.length >= 50) return;
  dpp.value.contentSpecificationIds.push(id);
  newId.value = '';
}
</script>

<template>
  <BoPageHead :eyebrow="t('backoffice.dpp.eyebrow')" :title="t('backoffice.dpp.title')" :sub="t('backoffice.dpp.lead')" />

  <section class="bo-card dpp" data-test="dpp-source">
    <h2 class="bo-card__title">{{ t('backoffice.dpp.source') }}</h2>
    <div class="modes" role="radiogroup" :aria-label="t('backoffice.dpp.source')">
      <label v-for="s in DPP_SOURCES" :key="s" class="mode" :class="{ 'is-active': dpp.source === s }">
        <input v-model="dpp.source" type="radio" name="dpp-source" :value="s" :data-test="`dpp-source-${s}`" />
        <span class="mode__text">
          <span class="mode__title">{{ t(s === 'submodel' ? 'backoffice.dpp.sourceSubmodel' : 'backoffice.dpp.sourceBackoffice') }}</span>
          <span class="mode__hint">{{ t(s === 'submodel' ? 'backoffice.dpp.sourceSubmodelHint' : 'backoffice.dpp.sourceBackofficeHint') }}</span>
          <span v-if="s === 'submodel'" class="mode__hint">{{ t('backoffice.dpp.expected') }}: <span class="mono">{{ DPP_SEMANTIC_ID }}</span></span>
        </span>
      </label>
    </div>
  </section>

  <section v-if="here" class="bo-card dpp" data-test="dpp-fields">
    <h2 class="bo-card__title">{{ t('backoffice.dpp.fields') }}</h2>
    <p class="note">{{ t('backoffice.dpp.fieldsHint') }}</p>

    <div v-for="f in autoFields" :key="f.key" class="fld is-auto" :data-test="`dpp-auto-${f.key}`">
      <span class="fld__head">
        <span class="fld__label">{{ t(`dpp.field.${f.key}`) }}</span>
        <span class="mono fld__tech">{{ f.tech }}</span>
        <span class="fld__tag">{{ t('backoffice.dpp.auto') }}</span>
      </span>
      <span class="fld__rule">{{ t(`backoffice.dpp.rule.${f.key}`) }}</span>
      <span class="mono fld__example">{{ f.value ? t('backoffice.dpp.example', { value: f.value }) : t('backoffice.dpp.noExample') }}</span>
    </div>

    <label class="fld">
      <span class="fld__head"><span class="fld__label">{{ t('dpp.field.schemaVersion') }}</span><span class="mono fld__tech">dppSchemaVersion</span><span class="fld__tag">{{ t('backoffice.dpp.required') }}</span></span>
      <AvInput v-model="dpp.schemaVersion" maxlength="300" data-test="dpp-schemaVersion" />
    </label>
    <label class="fld">
      <span class="fld__head"><span class="fld__label">{{ t('dpp.field.status') }}</span><span class="mono fld__tech">dppStatus</span><span class="fld__tag">{{ t('backoffice.dpp.required') }}</span></span>
      <AvInput v-model="dpp.status" maxlength="300" data-test="dpp-status" />
    </label>
    <label class="fld">
      <span class="fld__head"><span class="fld__label">{{ t('dpp.field.lastUpdate') }}</span><span class="mono fld__tech">lastUpdate</span><span class="fld__tag">{{ t('backoffice.dpp.required') }}</span></span>
      <AvInput v-model="dpp.lastUpdate" type="date" class="fld__date" data-test="dpp-lastUpdate" />
    </label>
    <label class="fld">
      <span class="fld__head"><span class="fld__label">{{ t('dpp.field.operatorId') }}</span><span class="mono fld__tech">economicOperatorId</span><span class="fld__tag">{{ t('backoffice.dpp.required') }}</span></span>
      <AvInput v-model="dpp.economicOperatorId" class="mono" maxlength="300" :invalid="!dpp.economicOperatorId.trim()" data-test="dpp-operatorId" />
      <span v-if="!dpp.economicOperatorId.trim()" class="fld__warn">{{ t('backoffice.dpp.missingOperator') }}</span>
    </label>
    <label class="fld">
      <span class="fld__head"><span class="fld__label">{{ t('dpp.field.facilityId') }}</span><span class="mono fld__tech">facilityId</span><span class="fld__tag is-optional">{{ t('backoffice.dpp.optional') }}</span></span>
      <AvInput v-model="dpp.facilityId" class="mono" maxlength="300" data-test="dpp-facilityId" />
    </label>
  </section>

  <section class="bo-card dpp" :class="{ 'is-muted': !here }" data-test="dpp-content">
    <h2 class="bo-card__title">{{ t('backoffice.dpp.content') }}</h2>
    <p class="note">{{ t('backoffice.dpp.contentHint') }}</p>
    <p v-if="!here" class="fld__warn">{{ t('backoffice.dpp.contentFromSubmodel') }}</p>
    <fieldset class="content-set" :disabled="!here">
      <legend class="sr">{{ t('backoffice.dpp.content') }}</legend>
      <label v-for="s in KNOWN_DPP_CONTENT" :key="s.id" class="check">
        <input type="checkbox" :checked="dpp.contentSpecificationIds.includes(s.id)" :data-test="`dpp-content-${s.id}`" @change="toggle(s.id, ($event.target as HTMLInputElement).checked)" />
        <span class="check__text">
          <span>{{ s.label }}</span>
          <span class="mono check__id">{{ s.id }}</span>
        </span>
      </label>
      <div v-for="id in custom" :key="id" class="check is-custom">
        <span class="mono check__id">{{ id }}</span>
        <button type="button" class="icon-btn is-danger" :aria-label="t('backoffice.content.removeId', { id })" @click="toggle(id, false)"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiClose" /></svg></button>
      </div>
      <form class="add-id" @submit.prevent="addCustom">
        <input v-model="newId" class="av-input mono" maxlength="500" :placeholder="t('backoffice.content.customId')" :aria-label="t('backoffice.content.customId')" data-test="dpp-content-custom" />
        <AvButton type="submit" size="sm" variant="outline" :disabled="!newId.trim()">{{ t('backoffice.content.add') }}</AvButton>
      </form>
      <span v-if="here && !dpp.contentSpecificationIds.length" class="note">{{ t('backoffice.dpp.noContent') }}</span>
    </fieldset>
  </section>
</template>

<style scoped>
.dpp {
  max-width: 760px;
  gap: 18px;
}
.dpp.is-muted .content-set {
  opacity: 0.55;
}
.note {
  margin: 0;
  font-size: 13px;
  color: #43454f;
}
.mono {
  font-family: var(--av-mono, monospace);
}
.modes {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.mode {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 14px 16px;
  border: 1px solid #d4d5d9;
  cursor: pointer;
  transition:
    border-color 160ms ease,
    background 160ms ease;
}
.mode:hover {
  border-color: #8a8c96;
}
.mode.is-active {
  border-color: #00a587;
  background: #e5f6f2;
}
.mode input {
  margin-top: 3px;
  width: 18px;
  height: 18px;
  accent-color: #00a587;
}
.mode__text {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.mode__title {
  font-size: 15px;
  font-weight: 700;
}
.mode__hint {
  font-size: 13px;
  color: #43454f;
  overflow-wrap: anywhere;
}
.fld {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 16px;
  border-top: 1px solid #e3e4e7;
}
.fld__head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 10px;
}
.fld__label {
  font-size: 15px;
  font-weight: 700;
}
.fld__tech {
  font-size: 12px;
  color: #5c5f6b;
}
.fld__tag {
  margin-left: auto;
  font-size: 12px;
  font-weight: 600;
  color: #00846d;
}
.fld__tag.is-optional {
  color: #5c5f6b;
}
.fld__rule {
  font-size: 14px;
  color: #43454f;
}
.fld__example {
  font-size: 13px;
  color: #1b1d26;
  background: #f6f7f8;
  padding: 8px 10px;
  overflow-wrap: anywhere;
}
.fld__date {
  max-width: 220px;
}
.fld__warn {
  margin: 0;
  font-size: 13px;
  color: #6b4500;
  background: #fff4e0;
  padding: 8px 10px;
}
.content-set {
  border: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.sr {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
}
.check {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  cursor: pointer;
}
.check input {
  margin-top: 3px;
  width: 18px;
  height: 18px;
  accent-color: #00a587;
}
.check__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 14px;
}
.check__id {
  font-size: 12px;
  color: #43454f;
  overflow-wrap: anywhere;
}
.check.is-custom {
  align-items: center;
  justify-content: space-between;
  cursor: default;
}
.icon-btn {
  all: unset;
  cursor: pointer;
  width: 36px;
  height: 36px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
}
.icon-btn:hover {
  background: #e3e4e7;
}
.icon-btn:focus-visible {
  outline: 2px solid #1c5db3;
}
.icon-btn svg {
  width: 20px;
  height: 20px;
  fill: #43454f;
}
.icon-btn.is-danger:hover svg {
  fill: #c93c3c;
}
.add-id {
  display: flex;
  gap: 8px;
  align-items: center;
}
.add-id .av-input {
  padding: 8px 10px;
  font-size: 13px;
}
</style>
