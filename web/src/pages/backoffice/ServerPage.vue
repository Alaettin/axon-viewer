<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { ITEM_ID_PLACEHOLDER, isValidHttpUrl, resolveAasIdTemplate, suggestAasIdTemplate } from '@axon-viewer/shared';
import BoPageHead from '../../components/backoffice/BoPageHead.vue';
import AvField from '../../components/ds/AvField.vue';
import AvInput from '../../components/ds/AvInput.vue';
import AvButton from '../../components/ds/AvButton.vue';
import AvBadge from '../../components/ds/AvBadge.vue';
import { useAdminStore } from '../../di/inject';
import { createAasApi } from '../../api/aasApi';
import { HttpError } from '../../api/httpClient';

const { t } = useI18n();
const admin = useAdminStore();
const server = computed(() => admin.draft.value!.server);

const baseUrlError = computed(() => (server.value.baseUrl && !isValidHttpUrl(server.value.baseUrl) ? t('backoffice.server.invalidUrl') : null));
const templateError = computed(() => {
  const tpl = server.value.aasIdTemplate;
  if (!tpl) return null;
  if (!tpl.includes(ITEM_ID_PLACEHOLDER)) return t('backoffice.server.missingPlaceholder', { placeholder: ITEM_ID_PLACEHOLDER });
  if (!isValidHttpUrl(tpl.replace(ITEM_ID_PLACEHOLDER, 'x'))) return t('backoffice.server.invalidUrl');
  return null;
});
const suggestion = computed(() => (isValidHttpUrl(server.value.baseUrl) ? suggestAasIdTemplate(server.value.baseUrl) : null));
const ownTemplate = resolveAasIdTemplate('', location.origin);
const viewerExample = computed(() => (server.value.testItemId ? `${location.origin}/${encodeURIComponent(server.value.testItemId)}` : null));

interface Step {
  label: string;
  state: 'pending' | 'ok' | 'fail' | 'skipped';
  detail?: string;
}
const steps = ref<Step[] | null>(null);
const checking = ref(false);

const describe = (e: unknown) => (e instanceof HttpError ? `HTTP ${e.status}` : (e as Error).message);

async function check() {
  checking.value = true;
  const s: Step[] = [
    { label: t('backoffice.server.stepDescription'), state: 'pending' },
    { label: t('backoffice.server.stepShell'), state: 'pending' },
  ];
  steps.value = s;
  const api = createAasApi(server.value);
  try {
    const d = await api.description();
    s[0] = { ...s[0]!, state: 'ok', detail: `${d.status} · ${d.ms} ms` };
  } catch (e) {
    s[0] = { ...s[0]!, state: 'fail', detail: describe(e) };
  }
  steps.value = [...s];
  if (!server.value.testItemId || templateError.value) {
    s[1] = { ...s[1]!, state: 'skipped', detail: t('backoffice.server.stepSkipped') };
  } else {
    try {
      const sh = await api.shell(server.value.testItemId);
      s[1] = { ...s[1]!, state: 'ok', detail: `${sh.status} · ${sh.ms} ms · ${sh.data.idShort ?? sh.data.id}` };
    } catch (e) {
      s[1] = { ...s[1]!, state: 'fail', detail: describe(e) };
    }
  }
  steps.value = [...s];
  checking.value = false;
}

const tone = (st: Step['state']) => (st === 'ok' ? 'success' : st === 'fail' ? 'critical' : st === 'skipped' ? 'neutral' : 'info');
</script>

<template>
  <BoPageHead :eyebrow="t('backoffice.server.eyebrow')" :title="t('backoffice.server.title')" :sub="t('backoffice.server.lead')" />

  <div class="cols">
    <section class="bo-card cols__main">
      <AvField :label="t('backoffice.server.baseUrl')" for="srv-base" :hint="t('backoffice.server.baseUrlHint')" :error="baseUrlError">
        <AvInput id="srv-base" v-model="server.baseUrl" placeholder="https://rc.test.dti.neoception.dev/" :invalid="!!baseUrlError" autocomplete="off" />
      </AvField>
      <AvField :label="t('backoffice.server.template')" for="srv-template" :hint="t('backoffice.server.templateHint', { placeholder: ITEM_ID_PLACEHOLDER, own: ownTemplate })" :error="templateError">
        <AvInput id="srv-template" v-model="server.aasIdTemplate" class="mono-input" :placeholder="ownTemplate" :invalid="!!templateError" autocomplete="off" />
      </AvField>
      <div v-if="suggestion && suggestion !== server.aasIdTemplate" class="suggest">
        <span class="mono suggest__value">{{ suggestion }}</span>
        <AvButton variant="outline" size="sm" @click="server.aasIdTemplate = suggestion">{{ t('backoffice.server.suggest') }}</AvButton>
      </div>
      <AvField :label="t('backoffice.server.testItem')" for="srv-item" :hint="t('backoffice.server.testItemHint')">
        <AvInput id="srv-item" v-model="server.testItemId" placeholder="VNDP77EV202504291" autocomplete="off" />
      </AvField>
      <div>
        <AvButton variant="secondary" :loading="checking" :disabled="!server.baseUrl || !!baseUrlError" @click="check">{{ checking ? t('backoffice.server.checking') : t('backoffice.server.check') }}</AvButton>
      </div>
    </section>

    <aside class="cols__side">
      <section v-if="steps" class="bo-card" aria-live="polite">
        <h2 class="bo-card__title">{{ t('backoffice.server.check') }}</h2>
        <div v-for="(s, i) in steps" :key="i" class="step">
          <AvBadge :tone="tone(s.state)" dot>{{ s.state === 'pending' ? '…' : s.state === 'ok' ? 'OK' : s.state === 'fail' ? '!' : '·' }}</AvBadge>
          <div class="step__text">
            <span class="step__label">{{ s.label }}</span>
            <span v-if="s.detail" class="mono step__detail">{{ s.detail }}</span>
          </div>
        </div>
      </section>
      <section v-if="viewerExample" class="bo-card">
        <h2 class="bo-card__title">{{ t('backoffice.server.exampleUrl') }}</h2>
        <a :href="viewerExample" target="_blank" rel="noopener" class="mono example">{{ viewerExample }}</a>
      </section>
    </aside>
  </div>
</template>

<style scoped>
.cols {
  display: flex;
  flex-wrap: wrap;
  gap: 24px;
  align-items: flex-start;
}
.cols__main {
  flex: 999 1 520px;
  max-width: 760px;
  gap: 20px;
}
.cols__side {
  flex: 1 1 320px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.mono-input {
  font-family: var(--av-mono);
  font-size: 14px;
}
.suggest {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  background: #e5f6f2;
  margin-top: -8px;
}
.suggest__value {
  flex: 1 1 260px;
  font-size: 13px;
  word-break: break-all;
}
.step {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  padding-top: 12px;
  border-top: 1px solid #e3e4e7;
}
.step__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.step__label {
  font-size: 14px;
  font-weight: 600;
}
.step__detail {
  font-size: 12px;
  color: #43454f;
  word-break: break-all;
}
.example {
  font-size: 13px;
  word-break: break-all;
}
</style>
