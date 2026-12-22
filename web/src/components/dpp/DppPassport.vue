<script setup lang="ts">
/**
 * Kopf der DPP-Ansicht: Produkt, Status und die Angaben des Passes in Klartext.
 * Begriffe des Metamodells (Teilmodell, semanticId) kommen hier nicht vor.
 */
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { mdiContentCopy } from '@mdi/js';
import AvBadge from '../ds/AvBadge.vue';
import type { DppMeta } from '../../domain/dppModel';
import { formatDate, isAbsoluteUrl } from '../../domain/aasHelpers';

const props = defineProps<{ meta: DppMeta; title: string }>();
const emit = defineEmits<{ copy: [value: string] }>();
const { t, te, locale } = useI18n();

const status = computed(() => {
  const s = props.meta.status;
  const key = `dpp.status.${s.toLowerCase()}`;
  return s ? (te(key) ? t(key) : s) : '';
});

interface Fact {
  key: string;
  label: string;
  value: string;
  /** lange Kennung: Schreibmaschinenschrift, Umbruch, Kopierknopf */
  id?: boolean;
  href?: string;
}
/** kurze Angaben nebeneinander */
const facts = computed<Fact[]>(() => {
  const m = props.meta;
  const missing = t('dpp.missing');
  return [
    { key: 'granularity', label: t('dpp.field.granularity'), value: m.granularity ? t(`dpp.granularity.${m.granularity}`) : missing },
    { key: 'lastUpdate', label: t('dpp.field.lastUpdate'), value: m.lastUpdate ? formatDate(m.lastUpdate, locale.value) : missing },
    { key: 'schemaVersion', label: t('dpp.field.schemaVersion'), value: m.schemaVersion || missing },
  ];
});
/** Kennungen als Zeilen, mit Kopierknopf */
const ids = computed<Fact[]>(() => {
  const m = props.meta;
  const missing = t('dpp.missing');
  const list: Fact[] = [{ key: 'operatorId', label: t('dpp.field.operatorId'), value: m.operatorId || missing, id: !!m.operatorId }];
  if (m.facilityId) list.push({ key: 'facilityId', label: t('dpp.field.facilityId'), value: m.facilityId, id: true });
  list.push(
    { key: 'productId', label: t('dpp.field.productId'), value: m.productId || missing, id: !!m.productId, href: isAbsoluteUrl(m.productId) ? m.productId : undefined },
    { key: 'passportId', label: t('dpp.field.passportId'), value: m.passportId || missing, id: !!m.passportId },
  );
  return list;
});
</script>

<template>
  <section class="pass" data-test="dpp-passport">
    <div class="pass__inner">
      <div class="pass__head">
        <div class="pass__titles">
          <span class="eyebrow">{{ t('dpp.eyebrow') }}</span>
          <h1 v-if="title" class="pass__title">{{ title }}</h1>
          <span v-else class="av-sk pass__title-sk" aria-hidden="true" />
        </div>
        <div class="pass__status">
          <span class="pass__status-label">{{ t('dpp.field.status') }}</span>
          <AvBadge v-if="status" :tone="meta.status.toLowerCase() === 'active' ? 'success' : 'neutral'" dot data-test="dpp-status">{{ status }}</AvBadge>
          <span v-else class="pass__missing" data-test="dpp-status">{{ t('dpp.missing') }}</span>
        </div>
      </div>

      <dl class="pass__facts">
        <div v-for="f in facts" :key="f.key" class="fact" :data-test="`dpp-${f.key}`">
          <dt class="fact__label">{{ f.label }}</dt>
          <dd class="fact__value">{{ f.value }}</dd>
        </div>
      </dl>

      <dl class="pass__ids">
        <div v-for="f in ids" :key="f.key" class="idrow" :data-test="`dpp-${f.key}`">
          <dt class="idrow__label">{{ f.label }}</dt>
          <dd class="idrow__value" :class="{ 'is-missing': !f.id }">
            <a v-if="f.href" :href="f.href" target="_blank" rel="noopener" class="idrow__text">{{ f.value }}</a>
            <span v-else class="idrow__text">{{ f.value }}</span>
            <button v-if="f.id" type="button" class="idrow__copy" :aria-label="t('dpp.copy', { label: f.label })" :title="t('dpp.copy', { label: f.label })" @click="emit('copy', f.value)">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiContentCopy" /></svg>
            </button>
          </dd>
        </div>
      </dl>
    </div>
  </section>
</template>

<style scoped>
.pass {
  background: #ffffff;
  border-bottom: 1px solid var(--av-line);
}
.pass__inner {
  max-width: 1440px;
  margin: 0 auto;
  padding: 48px 32px 40px;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 32px;
}
.pass__head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 24px;
  flex-wrap: wrap;
}
.pass__titles {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}
.pass__title {
  margin: 0;
  font-size: 44px;
  line-height: 1.1;
  letter-spacing: -0.01em;
  font-weight: var(--av-heading-weight);
  overflow-wrap: anywhere;
}
.pass__title-sk {
  width: min(360px, 80vw);
  height: 48px;
}
.pass__status {
  display: flex;
  align-items: center;
  gap: 10px;
}
.pass__status-label {
  font-size: 13px;
  color: var(--av-muted);
}
.pass__missing {
  font-size: 14px;
  color: var(--av-muted);
}
.pass__facts {
  margin: 0;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr));
  gap: 12px;
}
.fact {
  background: var(--av-bg);
  border-radius: var(--av-card-radius);
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
.fact__label {
  font-size: 13px;
  color: var(--av-muted);
}
.fact__value {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.pass__ids {
  margin: 0;
  display: flex;
  flex-direction: column;
}
.idrow {
  display: grid;
  grid-template-columns: 220px minmax(0, 1fr);
  gap: 4px 24px;
  align-items: center;
  padding: 12px 0;
  border-top: 1px solid var(--av-line);
}
.idrow:last-child {
  border-bottom: 1px solid var(--av-line);
}
.idrow__label {
  font-size: 14px;
  color: var(--av-muted);
}
.idrow__value {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  font-family: var(--av-mono);
  font-size: 14px;
}
.idrow__value.is-missing {
  font-family: inherit;
  color: var(--av-muted);
}
.idrow__text {
  min-width: 0;
  overflow-wrap: anywhere;
  color: inherit;
}
a.idrow__text {
  color: var(--av-link);
}
.idrow__copy {
  all: unset;
  cursor: pointer;
  flex: none;
  width: 32px;
  height: 32px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--av-button-radius);
}
.idrow__copy:hover {
  background: var(--av-line);
}
.idrow__copy:focus-visible {
  outline: 2px solid var(--av-hero);
}
.idrow__copy svg {
  width: 16px;
  height: 16px;
  fill: var(--av-muted);
}
@media (max-width: 759px) {
  .pass__inner {
    padding: 28px 20px 24px;
    gap: 20px;
  }
  .pass__title {
    font-size: 28px;
  }
  .pass__title-sk {
    height: 31px;
  }
  .idrow {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
