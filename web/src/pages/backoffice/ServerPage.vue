<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { dtiIds, isValidHttpUrl, resolveIdDomain } from '@axon-viewer/shared';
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
const domainError = computed(() => (server.value.idDomain.trim() && !isValidHttpUrl(server.value.idDomain) ? t('backoffice.server.invalidUrl') : null));
const ownDomain = `${location.origin}/`;
/** Wie Axon Core die Kennungen bildet, mit der Test-Item-ID als Beispiel. */
const idRows = computed(() => {
  const ids = dtiIds(resolveIdDomain(server.value.idDomain, location.origin), server.value.testItemId.trim() || '<Item-ID>');
  return [
    { label: t('backoffice.server.assetId'), rule: t('backoffice.server.ruleAsset'), value: ids.assetId },
    { label: t('backoffice.server.aasId'), rule: t('backoffice.server.ruleAas'), value: ids.aasId },
    { label: t('backoffice.server.submodelId'), rule: t('backoffice.server.ruleSubmodel'), value: ids.submodelId },
  ];
});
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
  if (!server.value.testItemId || domainError.value) {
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
      <AvField :label="t('backoffice.server.idDomain')" for="srv-domain" :hint="t('backoffice.server.idDomainHint', { own: ownDomain })" :error="domainError">
        <AvInput id="srv-domain" v-model="server.idDomain" placeholder="https://viewer-rc.test.dti.neoception.dev/at" :invalid="!!domainError" autocomplete="off" />
      </AvField>
      <AvField :label="t('backoffice.server.testItem')" for="srv-item" :hint="t('backoffice.server.testItemHint')">
        <AvInput id="srv-item" v-model="server.testItemId" placeholder="VNDP77EV202504291" autocomplete="off" />
      </AvField>
      <table class="ids" data-test="id-rules">
        <thead>
          <tr>
            <th>{{ t('backoffice.server.idValue') }}</th>
            <th>{{ t('backoffice.server.idFormed') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in idRows" :key="r.label">
            <th scope="row">{{ r.label }}</th>
            <td>
              <span class="ids__rule">{{ r.rule }}</span>
              <span class="mono ids__value">{{ r.value }}</span>
            </td>
          </tr>
        </tbody>
      </table>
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
.ids {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}
.ids th,
.ids td {
  text-align: left;
  vertical-align: top;
  padding: 8px 12px 8px 0;
  border-top: 1px solid #e3e4e7;
}
.ids thead th {
  border-top: 0;
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: #43454f;
}
.ids tbody th {
  font-weight: 600;
  white-space: nowrap;
}
.ids__rule,
.ids__value {
  display: block;
}
.ids__value {
  font-size: 12px;
  color: #43454f;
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
