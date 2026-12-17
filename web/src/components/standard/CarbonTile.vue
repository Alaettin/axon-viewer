<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import AllData from './AllData.vue';
import TileShell from './TileShell.vue';
import CountUp from './CountUp.vue';
import icon from '../../assets/ds/icons/trend-down.svg';
import type { CarbonPart, StandardModel } from '../../domain/standardModel';

/**
 * Kennzahl als große Zahl, darunter Anteil je Lebenszyklusphase als ein segmentierter Balken.
 * Teile in fester Reihenfolge der AAS, Abstufung einer Farbe (Weiß auf der Hero-Fläche),
 * Legende mit Wert und Anteil, damit die Zuordnung nie nur an der Farbe hängt.
 */
defineOptions({ inheritAttrs: false });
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
  <TileShell
    v-bind="$attrs"
    class="co2"
    special
    inverse
    :icon="icon"
    tone="blue"
    :title="t('standard.carbon.title')"
    :sub="per"
    :summary="`${carbon.total} ${t('standard.carbon.unit')}`"
  >
    <template #default="{ visible }">
      <div class="co2__main">
        <div class="co2__figure">
          <div class="co2__value">
            <CountUp class="co2__num" :text="carbon.total" />
            <span class="co2__unit">{{ t('standard.carbon.unit') }}</span>
          </div>
          <span class="co2__sub">{{ t('standard.carbon.sub') }}</span>
        </div>

        <div v-if="carbon.parts.length > 1" class="co2__split">
          <div class="co2__bar" role="img" :aria-label="carbon.parts.map((p) => `${partName(p)} ${p.label} ${t('standard.carbon.unit')}`).join(', ')">
            <!-- Balken wachsen von links, sobald die Kachel zu sehen ist -->
            <span
              v-for="(p, i) in carbon.parts"
              :key="i"
              class="co2__seg"
              :style="{ flexGrow: visible ? Math.max(p.value, 0) : 0.0001, opacity: tone(i), transitionDelay: `${150 + i * 120}ms` }"
              :title="`${partName(p)}: ${p.label} ${t('standard.carbon.unit')} (${t('standard.carbon.share', { p: share(p) })})`"
            />
          </div>
          <ul class="co2__legend stagger" :class="{ 'is-live': visible }">
            <li v-for="(p, i) in carbon.parts" :key="i">
              <span class="co2__swatch" :style="{ opacity: tone(i) }" aria-hidden="true" />
              <span class="co2__name">{{ partName(p) }}</span>
              <b class="co2__part"><CountUp :text="p.label" /></b>
              <span class="co2__share">{{ share(p) }} %</span>
            </li>
          </ul>
        </div>
        <span v-else-if="carbon.parts[0]?.phases.length" class="co2__phases">{{ partName(carbon.parts[0]) }}</span>
      </div>

      <ul v-if="meta.length" class="co2__meta">
        <li v-for="m in meta" :key="m">{{ m }}</li>
      </ul>

      <AllData :nodes="carbon.tree" />
    </template>
  </TileShell>
</template>

<style scoped>
.co2__main {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 32px 64px;
}
.co2__figure {
  flex: 0 1 auto;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.co2__value {
  display: flex;
  align-items: baseline;
  gap: 12px;
}
.co2__num {
  font-family: var(--av-font-heading);
  font-size: 96px;
  font-weight: var(--av-heading-strong);
  letter-spacing: -0.04em;
  line-height: 0.95;
}
.co2__unit {
  font-size: 20px;
  font-weight: 600;
}
.co2__sub {
  font-size: 15px;
  opacity: 0.88;
}
.co2__split {
  flex: 1 1 360px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 18px;
}
.co2__bar {
  display: flex;
  height: 14px;
  gap: 3px;
}
.co2__seg {
  min-width: 4px;
  flex-basis: 0;
  background: var(--av-on-hero);
  transition: flex-grow 1100ms var(--av-ease);
}
.co2__seg:first-child {
  border-radius: 6px 0 0 6px;
}
.co2__seg:last-child {
  border-radius: 0 6px 6px 0;
}
.co2__legend,
.co2__meta {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
  font-size: 15px;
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
  flex: 0 0 48px;
  text-align: right;
  opacity: 0.88;
}
.co2__phases {
  font-size: 15px;
}
.co2__meta {
  flex-direction: row;
  flex-wrap: wrap;
  gap: 4px 24px;
  font-size: 13px;
  opacity: 0.88;
}
@media (max-width: 759px) {
  .co2__main {
    gap: 18px;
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
@media (prefers-reduced-motion: reduce) {
  .co2__seg {
    transition: none;
  }
}
</style>
