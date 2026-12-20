<script setup lang="ts">
/**
 * Backoffice „DPP“: woher die Metadaten des Passes kommen (Teilmodell des Assets, Teilmodell sonst hier,
 * oder hier für alle Assets), an welcher semanticId das Teilmodell erkannt wird,
 * die Angaben selbst, welche Teilmodelle zum Pass gehören (contentSpecificationIds) und wie die
 * Schnittstelle Sprachkennungen ausgibt.
 */
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { DPP_SEMANTIC_ID, DPP_SOURCES, KNOWN_DPP_CONTENT, LANGUAGE_TAG_FROM, LANGUAGE_TAG_TO, MAX_LANGUAGE_TAGS, resolveIdDomain } from '@axon-viewer/shared';
import BoPageHead from '../../components/backoffice/BoPageHead.vue';
import EntryForm from '../../components/backoffice/EntryForm.vue';
import EntryRow from '../../components/backoffice/EntryRow.vue';
import AvButton from '../../components/ds/AvButton.vue';
import AvInput from '../../components/ds/AvInput.vue';
import { useAdminStore } from '../../di/inject';
import { usePreviewAsset } from '../../composables/usePreviewAsset';
import { dppFromConfig } from '../../domain/dppModel';

const { t } = useI18n();
const admin = useAdminStore();
const draft = computed(() => admin.draft.value!);
const dpp = computed(() => draft.value.dpp);
/** Angaben von hier gelten: für alle Produkte oder für die ohne Teilmodell */
const here = computed(() => dpp.value.source !== 'submodel');
const usesSubmodel = computed(() => dpp.value.source !== 'backoffice');
const semanticIdMissing = computed(() => !dpp.value.metadataSemanticId.trim());
const SOURCE_KEYS = { submodel: 'Submodel', auto: 'Auto', backoffice: 'Backoffice' } as const;

/* Beispielwerte für die automatischen Angaben: immer das Beispielprodukt */
const preview = usePreviewAsset();
const example = computed(() => {
  const origin = typeof location === 'undefined' ? '' : location.origin;
  return dppFromConfig(dpp.value, preview.shell, preview.itemId, resolveIdDomain(draft.value.server.idDomain, origin));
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
const MAX_IDS = 50;
const idError = computed(() => {
  const id = newId.value.trim();
  if (!id) return null;
  if (dpp.value.contentSpecificationIds.includes(id) || KNOWN_DPP_CONTENT.some((s) => s.id === id)) return t('backoffice.dpp.idTaken');
  if (dpp.value.contentSpecificationIds.length >= MAX_IDS) return t('backoffice.dpp.idFull', { n: MAX_IDS });
  return null;
});
function addCustom() {
  const id = newId.value.trim();
  if (!id || idError.value) return;
  dpp.value.contentSpecificationIds.push(id);
  newId.value = '';
}

/* Sprachkennungen im Pass der Schnittstelle: das Land steht nicht im Produkt, also legt man es hier fest */
const tag = ref({ from: '', to: '' });
const tagFromError = computed(() => {
  const from = tag.value.from.trim();
  if (!from) return null;
  if (!LANGUAGE_TAG_FROM.test(from)) return t('backoffice.dpp.langFromInvalid');
  if (dpp.value.languageTags.some((l) => l.from.toLowerCase() === from.toLowerCase())) return t('backoffice.dpp.langTaken');
  return null;
});
const tagToError = computed(() => {
  const to = tag.value.to.trim();
  return to && !LANGUAGE_TAG_TO.test(to) ? t('backoffice.dpp.langToInvalid') : null;
});
const tagValid = computed(() => !!tag.value.from.trim() && !!tag.value.to.trim() && !tagFromError.value && !tagToError.value);
const tagBlocked = computed(() => (dpp.value.languageTags.length >= MAX_LANGUAGE_TAGS ? t('backoffice.dpp.langFull', { n: MAX_LANGUAGE_TAGS }) : null));
function addTag() {
  dpp.value.languageTags.push({ from: tag.value.from.trim(), to: tag.value.to.trim() });
  tag.value = { from: '', to: '' };
}
</script>

<template>
  <BoPageHead :title="t('backoffice.dpp.title')" :sub="t('backoffice.dpp.lead')" />

  <section class="bo-card dpp" data-test="dpp-source">
    <h2 class="bo-card__title">{{ t('backoffice.dpp.source') }}</h2>
    <div class="modes" role="radiogroup" :aria-label="t('backoffice.dpp.source')">
      <label v-for="s in DPP_SOURCES" :key="s" class="mode" :class="{ 'is-active': dpp.source === s }">
        <input v-model="dpp.source" type="radio" name="dpp-source" :value="s" :data-test="`dpp-source-${s}`" />
        <span class="mode__text">
          <span class="mode__title">{{ t(`backoffice.dpp.source${SOURCE_KEYS[s]}`) }}</span>
          <span class="mode__hint">{{ t(`backoffice.dpp.source${SOURCE_KEYS[s]}Hint`) }}</span>
        </span>
      </label>
    </div>
    <div v-if="usesSubmodel" class="fld" data-test="dpp-semanticId-field">
      <span class="fld__head">
        <label class="fld__label" for="dpp-semanticId">{{ t('backoffice.dpp.semanticId') }}</label>
        <span class="fld__tag">{{ t('backoffice.dpp.required') }}</span>
      </span>
      <span class="fld__rule">{{ t('backoffice.dpp.semanticIdHint') }}</span>
      <span class="sem">
        <AvInput id="dpp-semanticId" v-model="dpp.metadataSemanticId" class="mono sem__input" maxlength="500" :invalid="semanticIdMissing" data-test="dpp-semanticId" />
        <AvButton v-if="dpp.metadataSemanticId.trim() !== DPP_SEMANTIC_ID" size="sm" variant="ghost" data-test="dpp-semanticId-reset" @click="dpp.metadataSemanticId = DPP_SEMANTIC_ID">{{ t('backoffice.dpp.semanticIdReset') }}</AvButton>
      </span>
      <span v-if="semanticIdMissing" class="fld__warn">{{ t('backoffice.dpp.semanticIdMissing') }}</span>
    </div>
  </section>

  <section v-if="here" class="bo-card dpp" data-test="dpp-fields">
    <h2 class="bo-card__title">{{ t('backoffice.dpp.fields') }}</h2>
    <p class="note">{{ t('backoffice.dpp.fieldsHint') }}</p>
    <p v-if="dpp.source === 'auto'" class="fld__warn" data-test="dpp-auto-hint">{{ t('backoffice.dpp.autoHint') }}</p>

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
      <form class="add-id" @submit.prevent="addCustom">
        <label class="bo-field add-id__field">
          <span class="bo-field__label">{{ t('backoffice.dpp.customId') }}</span>
          <AvInput v-model="newId" class="mono" maxlength="500" :invalid="!!idError" :placeholder="t('backoffice.dpp.customIdHint')" data-test="dpp-content-custom" />
          <span v-if="idError" class="bo-field__error">{{ idError }}</span>
        </label>
        <AvButton type="submit" size="sm" :disabled="!newId.trim() || !!idError">{{ t('backoffice.form.add') }}</AvButton>
      </form>
      <label v-for="s in KNOWN_DPP_CONTENT" :key="s.id" class="check">
        <input type="checkbox" :checked="dpp.contentSpecificationIds.includes(s.id)" :data-test="`dpp-content-${s.id}`" @change="toggle(s.id, ($event.target as HTMLInputElement).checked)" />
        <span class="check__text">
          <span>{{ s.label }}</span>
          <span class="bo-id">{{ s.id }}</span>
        </span>
      </label>
      <ul v-if="custom.length" class="bo-list">
        <EntryRow v-for="id in custom" :key="id" :name="id" :editable="false" @remove="toggle(id, false)">
          <span class="bo-id">{{ id }}</span>
        </EntryRow>
      </ul>
      <span v-if="here && !dpp.contentSpecificationIds.length" class="bo-note">{{ t('backoffice.dpp.noContent') }}</span>
    </fieldset>
  </section>

  <section class="bo-card dpp" data-test="dpp-languages">
    <h2 class="bo-card__title">{{ t('backoffice.dpp.languages') }}</h2>
    <p class="note">{{ t('backoffice.dpp.languagesHint') }}</p>
    <EntryForm :title="t('backoffice.dpp.langFormNew')" :valid="tagValid" :blocked="tagBlocked" @submit="addTag">
      <div class="lang-pair">
        <label class="bo-field">
          <span class="bo-field__label">{{ t('backoffice.dpp.langFrom') }}</span>
          <AvInput v-model="tag.from" class="mono" maxlength="20" :invalid="!!tagFromError" placeholder="de" data-test="dpp-lang-from" />
          <span v-if="tagFromError" class="bo-field__error" data-test="dpp-lang-error">{{ tagFromError }}</span>
        </label>
        <label class="bo-field">
          <span class="bo-field__label">{{ t('backoffice.dpp.langTo') }}</span>
          <AvInput v-model="tag.to" class="mono" maxlength="20" :invalid="!!tagToError" placeholder="de-DE" data-test="dpp-lang-to" />
          <span v-if="tagToError" class="bo-field__error" data-test="dpp-lang-error">{{ tagToError }}</span>
        </label>
      </div>
    </EntryForm>
    <p class="bo-list-head">{{ t('backoffice.dpp.langListTitle', { n: dpp.languageTags.length }) }}</p>
    <ul v-if="dpp.languageTags.length" class="bo-list">
      <EntryRow v-for="(l, i) in dpp.languageTags" :key="l.from" :name="l.from" :editable="false" @remove="dpp.languageTags.splice(i, 1)">
        <span class="mono" data-test="dpp-lang-row">{{ l.from }} → {{ l.to }}</span>
      </EntryRow>
    </ul>
    <p v-else class="bo-empty" data-test="dpp-lang-empty">{{ t('backoffice.dpp.langEmpty') }}</p>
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
.sem {
  display: flex;
  gap: 8px;
  align-items: center;
}
.sem__input {
  flex: 1;
  min-width: 0;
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
.add-id {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  padding: 14px;
  border-radius: 8px;
  background: #f6f7f8;
  border: 1px solid #e3e4e7;
}
.add-id__field {
  flex: 1;
}
.lang-pair {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
@media (max-width: 600px) {
  .lang-pair {
    grid-template-columns: minmax(0, 1fr);
  }
}
.add-id :deep(.av-btn) {
  margin-top: 25px;
}
.add-id .av-input {
  padding: 8px 10px;
  font-size: 13px;
}
</style>
