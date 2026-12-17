<script setup lang="ts">
/** CO₂-Fußabdruck, Variante „Leiste“: Summe groß, daneben eine gestapelte Leiste nach Lebensphase. */
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import CountUp from '../CountUp.vue';
import { partColor, phaseRange, stageOf } from './carbon';
import type { CarbonPart, StandardModel } from '../../../domain/standardModel';

const props = defineProps<{ carbon: NonNullable<StandardModel['carbon']> }>();
const { t, locale } = useI18n();
const sum = computed(() => props.carbon.parts.reduce((s, p) => s + p.value, 0));
const pct = (p: CarbonPart) => (sum.value > 0 ? new Intl.NumberFormat(locale.value, { maximumFractionDigits: 0 }).format((p.value / sum.value) * 100) : '0');
const name = (p: CarbonPart) => {
  const s = stageOf(p);
  return s ? t(`standard.carbon.stage.${s}`) : phaseRange(p, t('standard.carbon.to'));
};
const per = computed(() => (props.carbon.reference ? t('standard.carbon.perRef', { ref: props.carbon.reference }) : t('standard.carbon.perPiece')));
</script>

<template>
  <div class="cb">
    <div class="cb__main">
      <div class="cb__figure">
        <CountUp class="cb__num" :text="carbon.total" />
        <div class="cb__unit">{{ t('standard.carbon.unitLong') }} {{ per }}</div>
      </div>
      <div v-if="carbon.parts.length" class="cb__split">
        <div class="cb__bar" role="img" :aria-label="carbon.parts.map((p) => `${name(p)} ${p.label} kg`).join(', ')">
          <span v-for="(p, i) in carbon.parts" :key="i" :style="{ flexGrow: p.value, background: partColor(i) }" />
        </div>
        <ul class="cb__legend">
          <li v-for="(p, i) in carbon.parts" :key="i">
            <span class="cb__dot" :style="{ background: partColor(i) }" />
            <span>
              <span class="cb__lname">{{ name(p) }} · {{ p.label }} kg</span>
              <span class="cb__lmeta">{{ [p.phases.length && stageOf(p) ? t('standard.carbon.phases', { list: phaseRange(p, t('standard.carbon.to')) }) : '', `${pct(p)} %`].filter(Boolean).join(', ') }}</span>
            </span>
          </li>
        </ul>
      </div>
    </div>
    <div v-if="carbon.methods.length || carbon.published || carbon.expires" class="cb__foot">
      <span v-if="carbon.methods.length">{{ t('standard.carbon.method') }} <b>{{ carbon.methods.join(', ') }}</b></span>
      <span v-if="carbon.published">{{ t('standard.carbon.published') }} <b>{{ carbon.published }}</b></span>
      <span v-if="carbon.expires">{{ t('standard.carbon.expires') }} <b>{{ carbon.expires }}</b></span>
    </div>
  </div>
</template>

<style scoped>
.cb {
  display: flex;
  flex-direction: column;
  gap: 24px;
}
.cb__main {
  display: flex;
  flex-wrap: wrap;
  gap: 24px 56px;
  align-items: flex-end;
}
.cb__num {
  display: block;
  font-family: var(--av-font-heading);
  font-size: 72px;
  font-weight: var(--av-heading-strong);
  line-height: 1;
  letter-spacing: -0.02em;
}
.cb__unit {
  font-size: 16px;
  font-weight: 600;
  color: var(--av-muted);
  margin-top: 8px;
}
.cb__split {
  flex: 1 1 360px;
  min-width: 0;
}
.cb__bar {
  display: flex;
  gap: 3px;
  height: 18px;
}
.cb__bar span {
  flex-basis: 0;
  min-width: 4px;
}
.cb__legend {
  list-style: none;
  margin: 14px 0 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 12px 32px;
}
.cb__legend li {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  font-size: 15px;
}
.cb__dot {
  flex: none;
  width: 12px;
  height: 12px;
  margin-top: 4px;
}
.cb__lname {
  display: block;
  font-weight: 700;
}
.cb__lmeta {
  display: block;
  font-size: 13px;
  color: var(--av-muted);
}
.cb__foot {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 24px;
  padding-top: 14px;
  border-top: 1px solid var(--av-line);
  font-size: 14px;
  color: var(--av-muted);
}
.cb__foot b {
  color: var(--av-text);
}
@container tile (max-width: 600px) {
  .cb__num {
    font-size: 52px;
  }
}
</style>
