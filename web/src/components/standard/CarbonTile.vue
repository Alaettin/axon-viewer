<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import AllData from './AllData.vue';
import type { CarbonPart, StandardModel } from '../../domain/standardModel';

/**
 * Kennzahl als große Zahl, darunter Anteil je Lebenszyklusphase als ein segmentierter Balken.
 * Teile in fester Reihenfolge der AAS, Abstufung einer Farbe (Weiß auf der Hero-Fläche),
 * Legende mit Wert und Anteil, damit die Zuordnung nie nur an der Farbe hängt.
 */
const props = defineProps<{ carbon: NonNullable<StandardModel['carbon']> }>();
const { t, locale } = useI18n();

const sum = computed(() => props.carbon.parts.reduce((s, p) => s + p.value, 0));
const partName = (p: CarbonPart) => (p.phases.length ? p.phases.join(', ') : p.kind === 'pcf' ? t('standard.carbon.production') : t('standard.carbon.transport'));
const share = (p: CarbonPart) => (sum.value > 0 ? new Intl.NumberFormat(locale.value, { maximumFractionDigits: 0 }).format((p.value / sum.value) * 100) : '0');
/** Deckkraft je Teil: erste Phase voll, weitere in klar getrennten Stufen */
const OPACITY = [1, 0.62, 0.38, 0.22];
const tone = (i: number) => OPACITY[Math.min(i, OPACITY.length - 1)];
const per = computed(() => (props.carbon.reference ? t('standard.carbon.per', { ref: props.carbon.reference }) : t('standard.carbon.perPiece')));
const meta = computed(() =>
  [
    props.carbon.methods.length ? `${t('standard.carbon.method')}: ${props.carbon.methods.join(', ')}` : '',
    props.carbon.published ? `${t('standard.carbon.published')}: ${props.carbon.published}` : '',
    props.carbon.expires ? `${t('standard.carbon.expires')}: ${props.carbon.expires}` : '',
  ].filter(Boolean),
);
</script>

<template>
  <article class="tile co2">
    <div class="co2__head">
      <h3 class="co2__title">{{ t('standard.carbon.title') }}</h3>
      <span class="co2__per">{{ per }}</span>
    </div>
    <div class="co2__value">
      <span class="co2__num">{{ carbon.total }}</span>
      <span class="co2__unit">{{ t('standard.carbon.unit') }}</span>
    </div>
    <span class="co2__sub">{{ t('standard.carbon.sub') }}</span>

    <template v-if="carbon.parts.length > 1">
      <div class="co2__bar" role="img" :aria-label="carbon.parts.map((p) => `${partName(p)} ${p.label} ${t('standard.carbon.unit')}`).join(', ')">
        <span
          v-for="(p, i) in carbon.parts"
          :key="i"
          class="co2__seg"
          :style="{ flex: `${Math.max(p.value, 0)} 1 0`, opacity: tone(i) }"
          :title="`${partName(p)}: ${p.label} ${t('standard.carbon.unit')} (${t('standard.carbon.share', { p: share(p) })})`"
        />
      </div>
      <ul class="co2__legend">
        <li v-for="(p, i) in carbon.parts" :key="i">
          <span class="co2__swatch" :style="{ opacity: tone(i) }" aria-hidden="true" />
          <span class="co2__name">{{ partName(p) }}</span>
          <b class="co2__part">{{ p.label }}</b>
          <span class="co2__share">{{ share(p) }} %</span>
        </li>
      </ul>
    </template>
    <span v-else-if="carbon.parts[0]?.phases.length" class="co2__phases">{{ partName(carbon.parts[0]) }}</span>

    <ul v-if="meta.length" class="co2__meta">
      <li v-for="m in meta" :key="m">{{ m }}</li>
    </ul>

    <AllData :nodes="carbon.tree" />
  </article>
</template>

<style scoped>
.co2 {
  /* Baum und Umschalter erben die Farben der Hero-Fläche */
  --av-text: var(--av-on-hero);
  --av-muted: color-mix(in srgb, var(--av-on-hero) 78%, transparent);
  --av-line: color-mix(in srgb, var(--av-on-hero) 24%, transparent);
  --av-link: var(--av-on-hero);
  --av-link-hover: var(--av-on-hero);
  background: var(--av-hero);
  color: var(--av-on-hero);
  padding: 32px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.co2__head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 12px;
}
.co2__title {
  font-size: 22px;
  font-weight: var(--av-heading-weight);
}
.co2__per {
  font-size: 13px;
  opacity: 0.88;
}
.co2__value {
  display: flex;
  align-items: baseline;
  gap: 12px;
}
.co2__num {
  font-family: var(--av-font-heading);
  font-size: 88px;
  font-weight: var(--av-heading-strong);
  letter-spacing: -0.04em;
  line-height: 0.95;
}
.co2__unit {
  font-size: 18px;
  font-weight: 600;
}
.co2__sub {
  font-size: 15px;
  opacity: 0.88;
}
.co2__bar {
  display: flex;
  height: 12px;
  gap: 2px;
}
.co2__seg {
  min-width: 4px;
  background: var(--av-on-hero);
}
.co2__seg:first-child {
  border-radius: 4px 0 0 4px;
}
.co2__seg:last-child {
  border-radius: 0 4px 4px 0;
}
.co2__legend,
.co2__meta {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 14px;
}
.co2__legend li {
  display: flex;
  align-items: center;
  gap: 10px;
}
.co2__swatch {
  flex: 0 0 auto;
  width: 12px;
  height: 12px;
  border-radius: 3px;
  background: var(--av-on-hero);
}
.co2__name {
  flex: 1 1 auto;
  min-width: 0;
  overflow-wrap: anywhere;
}
.co2__share {
  flex: 0 0 44px;
  text-align: right;
  opacity: 0.88;
}
.co2__phases {
  font-size: 14px;
}
.co2__meta {
  gap: 4px;
  font-size: 13px;
  opacity: 0.88;
}
@media (max-width: 759px) {
  .co2 {
    padding: 24px 20px;
    gap: 14px;
  }
  .co2__title {
    font-size: 18px;
  }
  .co2__num {
    font-size: 64px;
  }
  .co2__unit {
    font-size: 16px;
  }
  .co2__sub {
    display: none;
  }
  .co2__bar {
    height: 10px;
  }
  .co2__legend {
    font-size: 13px;
  }
}
</style>
