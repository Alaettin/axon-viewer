<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import AvBadge from '../ds/AvBadge.vue';
import AvButton from '../ds/AvButton.vue';
import type { AssetAdministrationShell } from '../../domain/aasTypes';

const props = defineProps<{
  shell: AssetAdministrationShell;
  hints: number;
  failed: number;
  /** erst nach dem Laden aller Teilmodelle ist die Zahl der Hinweise endgültig */
  complete: boolean;
  mobile: boolean;
  downloading: boolean;
}>();
const emit = defineEmits<{ aasx: [] }>();
const { t } = useI18n();

const admin = computed(() => {
  const a = props.shell.administration;
  if (!a?.version && !a?.revision) return null;
  return [a.version && `v${a.version}`, a.revision && `rev ${a.revision}`].filter(Boolean).join(' · ');
});
const derivedFrom = computed(() => props.shell.derivedFrom?.keys?.[0]?.value ?? null);
const specificCount = computed(() => props.shell.assetInformation.specificAssetIds?.length ?? 0);
const smCount = computed(() => props.shell.submodels?.length ?? 0);
</script>

<template>
  <!-- Desktop -->
  <section v-if="!mobile" class="ss">
    <div class="ss__inner">
      <div class="ss__id">
        <span class="eyebrow">{{ t('expert.shell') }}</span>
        <span class="mono ss__idshort">{{ shell.idShort ?? shell.id }}</span>
        <span class="mono ss__aasid">id · {{ shell.id }}</span>
      </div>
      <dl class="ss__attrs">
        <div v-if="shell.assetInformation.assetKind"><dt>assetKind</dt><dd class="mono">{{ shell.assetInformation.assetKind }}</dd></div>
        <div v-if="shell.assetInformation.globalAssetId"><dt>globalAssetId</dt><dd class="mono is-break" :title="shell.assetInformation.globalAssetId">{{ shell.assetInformation.globalAssetId }}</dd></div>
        <div v-if="derivedFrom"><dt>derivedFrom</dt><dd class="mono is-break">{{ derivedFrom }}</dd></div>
        <div v-if="admin"><dt>administration</dt><dd class="mono">{{ admin }}</dd></div>
        <div><dt>specificAssetIds</dt><dd class="mono">{{ t('expert.entries', { count: specificCount }) }}</dd></div>
        <div><dt>submodels</dt><dd class="mono">{{ t('expert.submodelRefs', { count: smCount }) }}</dd></div>
      </dl>
      <div class="ss__actions">
        <AvButton variant="outline" size="sm" :loading="downloading" @click="emit('aasx')">{{ t('expert.aasx') }}</AvButton>
      </div>
    </div>
    <div class="ss__hints">
      <AvBadge v-if="complete" :tone="hints ? 'warning' : 'success'" dot>{{ hints ? t('expert.hints', { count: hints }, hints) : t('expert.noHints') }}</AvBadge>
      <span v-if="complete && hints" class="ss__hint-text">{{ t('expert.hintNoSemantic', { count: hints }, hints) }}</span>
      <AvBadge v-if="failed" tone="critical" dot>{{ t('state.submodelFailed', { count: failed }, failed) }}</AvBadge>
    </div>
  </section>

  <!-- Mobil -->
  <section v-else class="ssm">
    <span class="eyebrow">{{ t('expert.shell') }}</span>
    <span class="mono ssm__idshort">{{ shell.idShort ?? shell.id }}</span>
    <dl class="ssm__attrs">
      <div v-if="shell.assetInformation.assetKind"><dt>assetKind</dt><dd class="mono">{{ shell.assetInformation.assetKind }}</dd></div>
      <div v-if="admin"><dt>administration</dt><dd class="mono">{{ admin }}</dd></div>
      <div v-if="derivedFrom"><dt>derivedFrom</dt><dd class="mono is-break">{{ derivedFrom }}</dd></div>
      <div><dt>submodels</dt><dd class="mono">{{ smCount }}</dd></div>
    </dl>
    <div class="ssm__badges">
      <AvBadge v-if="complete" :tone="hints ? 'warning' : 'success'">{{ hints ? t('expert.hints', { count: hints }, hints) : t('expert.noHints') }}</AvBadge>
      <AvBadge v-if="failed" tone="critical">{{ t('state.submodelFailed', { count: failed }, failed) }}</AvBadge>
    </div>
  </section>
</template>

<style scoped>
.ss {
  background: #ffffff;
  border-bottom: 1px solid #e3e4e7;
}
.ss__inner {
  max-width: 1600px;
  margin: 0 auto;
  padding: 20px 24px;
  display: flex;
  flex-wrap: wrap;
  gap: 16px 40px;
  align-items: flex-start;
}
.ss__id {
  flex: 1 1 360px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.ss__idshort {
  font-size: 22px;
  font-weight: 700;
  overflow-wrap: anywhere;
}
.ss__aasid {
  font-size: 12px;
  color: #43454f;
  word-break: break-all;
}
.ss__attrs {
  flex: 3 1 640px;
  margin: 0;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 12px 24px;
  font-size: 13px;
}
.ss__attrs dt,
.ssm__attrs dt {
  color: #43454f;
}
.ss__attrs dd {
  margin: 4px 0 0;
  font-weight: 600;
}
.is-break {
  word-break: break-all;
}
.ss__actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.ss__hints {
  max-width: 1600px;
  margin: 0 auto;
  padding: 0 24px 16px;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
}
.ss__hint-text {
  font-size: 13px;
  color: #43454f;
}

.ssm {
  background: #ffffff;
  padding: 18px 20px;
  border-bottom: 1px solid #e3e4e7;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.ssm__idshort {
  font-size: 17px;
  font-weight: 700;
  word-break: break-all;
}
.ssm__attrs {
  margin: 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 16px;
  font-size: 12px;
}
.ssm__attrs dd {
  margin: 2px 0 0;
  font-weight: 600;
}
.ssm__badges {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
</style>
