<script setup lang="ts">
/** CO₂-Fußabdruck, Variante „Farbfläche“: Summe auf der Hero-Farbe, Phasen als Zeilen mit Anteil. */
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import CountUp from '../CountUp.vue';
import { partColor, phaseRange, stageOf } from './carbon';
import type { CarbonPart, StandardModel } from '../../../domain/standardModel';

const props = defineProps<{ carbon: NonNullable<StandardModel['carbon']> }>();
const { t } = useI18n();
const sum = computed(() => props.carbon.parts.reduce((s, p) => s + p.value, 0));
const width = (p: CarbonPart) => `${sum.value > 0 ? Math.max(1, (p.value / sum.value) * 100) : 0}%`;
const name = (p: CarbonPart) => {
  const s = stageOf(p);
  return s ? t(`standard.carbon.stage.${s}`) : phaseRange(p, t('standard.carbon.to'));
};
const per = computed(() => (props.carbon.reference ? t('standard.carbon.perRef', { ref: props.carbon.reference }) : t('standard.carbon.perPiece')));
</script>

<template>
  <div class="cp">
    <div class="cp__panel">
      <CountUp class="cp__num" :text="carbon.total" />
      <div class="cp__unit">{{ t('standard.carbon.unitLong') }} {{ per }}</div>
      <div v-if="carbon.methods.length" class="cp__method">{{ t('standard.carbon.calculated', { method: carbon.methods.join(', ') }) }}</div>
    </div>
    <div class="cp__rows">
      <div v-for="(p, i) in carbon.parts" :key="i" class="cp__row">
        <span class="cp__name">{{ name(p) }}</span>
        <span class="cp__value">{{ p.label }} kg</span>
        <span class="cp__track"><span :style="{ width: width(p), background: partColor(i) }" /></span>
        <span v-if="p.phases.length && stageOf(p)" class="cp__meta">{{ t('standard.carbon.phases', { list: phaseRange(p, t('standard.carbon.to')) }) }}</span>
      </div>
      <div v-if="carbon.published || carbon.expires" class="cp__dates">
        <span v-if="carbon.published">{{ t('standard.carbon.published') }} <b>{{ carbon.published }}</b></span>
        <span v-if="carbon.expires">{{ t('standard.carbon.expires') }} <b>{{ carbon.expires }}</b></span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.cp {
  display: flex;
  margin: 0 -32px;
  border-top: 1px solid var(--av-line);
}
.cp__panel {
  flex: 0 0 360px;
  box-sizing: border-box;
  background: var(--av-hero);
  color: var(--av-on-hero);
  padding: 32px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.cp__num {
  display: block;
  font-family: var(--av-font-heading);
  font-size: 80px;
  font-weight: var(--av-heading-strong);
  line-height: 1;
  letter-spacing: -0.02em;
}
.cp__unit {
  font-size: 16px;
  color: color-mix(in srgb, var(--av-on-hero) 88%, transparent);
}
.cp__method {
  margin-top: auto;
  padding-top: 24px;
  font-size: 13px;
  color: color-mix(in srgb, var(--av-on-hero) 75%, transparent);
}
.cp__rows {
  flex: 1 1 auto;
  min-width: 0;
  padding: 28px 32px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}
.cp__row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 6px 24px;
  align-items: center;
}
.cp__name {
  font-weight: 700;
  font-size: 17px;
}
.cp__value {
  font-weight: 800;
  font-size: 20px;
  text-align: right;
}
.cp__track {
  grid-column: 1 / -1;
  height: 10px;
  background: var(--av-primary-tint);
}
.cp__track span {
  display: block;
  height: 100%;
}
.cp__meta {
  grid-column: 1 / -1;
  font-size: 13px;
  color: var(--av-muted);
}
.cp__dates {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 24px;
  padding-top: 14px;
  border-top: 1px solid var(--av-line);
  font-size: 14px;
  color: var(--av-muted);
}
.cp__dates b {
  color: var(--av-text);
}
@container tile (max-width: 700px) {
  .cp {
    flex-direction: column;
    margin: 0 -20px;
  }
  .cp__panel {
    flex: none;
    padding: 24px 20px;
  }
  .cp__num {
    font-size: 56px;
  }
  .cp__rows {
    padding: 20px;
  }
}
</style>
