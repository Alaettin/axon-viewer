<script setup lang="ts">
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import TileShell from './TileShell.vue';
import AllData from './AllData.vue';
import icon from '../../assets/ds/icons/service.svg';
import type { Field, StandardModel } from '../../domain/standardModel';

/** Digitales Typenschild: Logo, Kernangaben, Anschrift und Kennzeichnungen als Plaketten. Hülle und Zustand über TileShell. */
defineOptions({ inheritAttrs: false });
defineProps<{ nameplate: NonNullable<StandardModel['nameplate']> }>();
const { t, te } = useI18n();
const label = (f: Field) => f.label ?? (te(`standard.field.${f.key}`) ? t(`standard.field.${f.key}`) : f.key);
const logoFailed = ref(false);
const failedMarks = ref(new Set<number>());
</script>

<template>
  <TileShell v-bind="$attrs" class="np" :icon="icon" tone="blue" special :title="t('standard.nameplate.title')" :sub="t('standard.nameplate.sub')">
    <template v-if="nameplate.logo && !logoFailed" #end>
      <img class="np__logo" :src="nameplate.logo" :alt="t('standard.nameplate.logo')" @error="logoFailed = true" />
    </template>
    <template #default="{ visible }">
      <dl v-if="nameplate.fields.length" class="np__grid stagger" :class="{ 'is-live': visible }">
        <div v-for="f in nameplate.fields" :key="f.key">
          <dt>{{ label(f) }}</dt>
          <dd :class="{ mono: ['serial', 'articleNumber', 'orderCode', 'productType', 'batch'].includes(f.key) }">{{ f.value }}</dd>
        </div>
      </dl>

      <div v-if="nameplate.address || nameplate.markings.length" class="np__foot">
        <div v-if="nameplate.address" class="np__address">
          <span class="eyebrow">{{ t('standard.nameplate.address') }}</span>
          <span>{{ nameplate.address }}</span>
        </div>
        <div v-if="nameplate.markings.length" class="np__marks">
          <span class="eyebrow">{{ t('standard.nameplate.markings') }}</span>
          <ul class="np__mark-list">
            <li
              v-for="(m, i) in nameplate.markings"
              :key="i"
              class="np__mark"
              :title="[m.certificate && t('standard.nameplate.certificate', { id: m.certificate }), m.validUntil && t('standard.nameplate.validUntil', { date: m.validUntil })].filter(Boolean).join(' · ') || undefined"
            >
              <img v-if="m.image && !failedMarks.has(i)" :src="m.image" :alt="m.name" @error="failedMarks.add(i)" />
              <span v-else class="np__mark-name">{{ m.name }}</span>
              <span v-if="m.image && !failedMarks.has(i) && m.name" class="np__mark-cap">{{ m.name }}</span>
            </li>
          </ul>
        </div>
      </div>

      <AllData :nodes="nameplate.tree" />
    </template>
  </TileShell>
</template>

<style scoped>
.np__logo {
  flex: 0 0 auto;
  max-width: 140px;
  max-height: 48px;
  object-fit: contain;
}
.np__grid {
  margin: 0;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 24px;
}
.np__grid > div {
  padding-left: 14px;
  border-left: 2px solid var(--av-primary-tint);
  transition: border-color 200ms var(--av-ease);
}
.np__grid > div:hover {
  border-left-color: var(--av-primary);
}
dt {
  font-size: 13px;
  color: var(--av-muted);
}
dd {
  margin: 6px 0 0;
  font-size: 18px;
  font-weight: 700;
  overflow-wrap: anywhere;
}
dd.mono {
  font-size: 16px;
  font-weight: 500;
}
.np__foot {
  display: flex;
  flex-wrap: wrap;
  gap: 24px 48px;
  padding-top: 24px;
  border-top: 1px solid var(--av-line);
}
.np__address,
.np__marks {
  display: flex;
  flex-direction: column;
  gap: 10px;
  font-size: calc(var(--av-base-size) - 1px);
  min-width: 0;
}
.np__address {
  flex: 1 1 240px;
}
.np__marks {
  flex: 2 1 320px;
}
.np__mark-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.np__mark {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 6px 12px;
  border: 1px solid var(--av-line-strong);
  border-radius: 6px;
  background: #ffffff;
}
.np__mark img {
  height: 30px;
  width: auto;
  max-width: 80px;
  object-fit: contain;
}
.np__mark-name {
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 0.02em;
}
.np__mark-cap {
  font-size: 12px;
  color: var(--av-muted);
}
@media (max-width: 1099px) {
  .np__grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 759px) {
  .np__grid {
    gap: 16px 12px;
  }
  .np__logo {
    max-width: 96px;
    max-height: 36px;
  }
  dd {
    margin-top: 4px;
    font-size: 16px;
  }
  .np__foot {
    padding-top: 16px;
  }
}
</style>
