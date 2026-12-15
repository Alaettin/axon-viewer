<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import type { StandardModel } from '../../domain/standardModel';

defineProps<{ carbon: NonNullable<StandardModel['carbon']> }>();
const { t } = useI18n();
const partLabel = (kind: 'pcf' | 'tcf') => (kind === 'pcf' ? t('standard.carbon.production') : t('standard.carbon.transport'));
</script>

<template>
  <article class="tile co2">
    <div class="co2__head">
      <h3 class="co2__title">{{ t('standard.carbon.title') }}</h3>
      <span class="co2__per">{{ t('standard.carbon.perPiece') }}</span>
    </div>
    <div class="co2__value">
      <span class="co2__num">{{ carbon.total }}</span>
      <span class="co2__unit">{{ t('standard.carbon.unit') }}</span>
    </div>
    <span class="co2__sub">{{ t('standard.carbon.sub') }}</span>
    <template v-if="carbon.parts.length > 1">
      <div class="co2__bar" aria-hidden="true">
        <span v-for="(p, i) in carbon.parts" :key="i" :style="{ flex: `${p.value} 1 0` }" :class="i === 0 ? 'is-first' : 'is-rest'" />
      </div>
      <div class="co2__legend">
        <span v-for="(p, i) in carbon.parts" :key="i"><b>{{ p.label }}</b> {{ partLabel(p.kind) }}</span>
      </div>
    </template>
  </article>
</template>

<style scoped>
.co2 {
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
}
.co2__title {
  font-size: 22px;
  font-weight: var(--av-heading-weight);
}
.co2__per {
  display: none;
  font-size: 12px;
  opacity: 0.88;
}
.co2__value {
  display: flex;
  align-items: baseline;
  gap: 12px;
}
.co2__num {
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
  gap: 3px;
}
.co2__bar .is-first {
  background: var(--av-on-hero);
}
.co2__bar .is-rest {
  background: var(--av-accent-on-dark);
}
.co2__legend {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  font-size: 14px;
}
@media (max-width: 759px) {
  .co2 {
    padding: 24px 20px;
    gap: 14px;
  }
  .co2__title {
    font-size: 18px;
  }
  .co2__per {
    display: inline;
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
