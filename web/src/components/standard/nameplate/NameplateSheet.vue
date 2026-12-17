<script setup lang="ts">
/** Typenschild, Variante „Datenblatt“: Angaben in Gruppen, Werte bündig rechts. */
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import NameplateFoot from './NameplateFoot.vue';
import { fieldLabel, MONO_FIELDS } from './fieldLabel';
import type { StandardModel } from '../../../domain/standardModel';

const props = defineProps<{ nameplate: NonNullable<StandardModel['nameplate']> }>();
const i18n = useI18n();
const { t } = i18n;
const GROUPS: { key: string; fields: string[] }[] = [
  { key: 'product', fields: ['manufacturer', 'productRoot', 'family', 'productType', 'model'] },
  { key: 'identity', fields: ['articleNumber', 'orderCode', 'serial', 'batch', 'dateOfManufacture', 'yearOfConstruction', 'origin', 'facility'] },
  { key: 'versions', fields: ['hardware', 'firmware', 'software'] },
];
const groups = computed(() => {
  const known = new Set(GROUPS.flatMap((g) => g.fields));
  const out = GROUPS.map((g) => ({ key: g.key, items: g.fields.map((k) => props.nameplate.fields.find((f) => f.key === k)).filter((f) => !!f) }));
  const other = props.nameplate.fields.filter((f) => !known.has(f.key));
  if (other.length) out[0]!.items.push(...other);
  return out.filter((g) => g.items.length);
});
</script>

<template>
  <div class="ns">
    <div class="ns__groups">
      <section v-for="g in groups" :key="g.key">
        <h4>{{ t(`standard.nameplate.group.${g.key}`) }}</h4>
        <div v-for="f in g.items" :key="f.key" class="ns__row">
          <span class="ns__label">{{ fieldLabel(i18n, f) }}</span>
          <span class="ns__value" :class="{ mono: MONO_FIELDS.has(f.key) }">{{ f.value }}</span>
        </div>
      </section>
    </div>
    <NameplateFoot :nameplate="nameplate" />
  </div>
</template>

<style scoped>
.ns {
  display: flex;
  flex-direction: column;
  gap: 24px;
}
.ns__groups {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr));
  gap: 8px 48px;
}
h4 {
  margin: 8px 0 4px;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: var(--av-eyebrow-tracking);
  text-transform: uppercase;
  color: var(--av-link);
}
.ns__row {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding: 12px 0;
  border-bottom: 1px solid var(--av-line);
  font-size: calc(var(--av-base-size) - 1px);
}
.ns__row:last-child {
  border-bottom: 0;
}
.ns__label {
  color: var(--av-muted);
}
.ns__value {
  font-weight: 600;
  text-align: right;
  overflow-wrap: anywhere;
}
.ns__value.mono {
  font-weight: 500;
}
</style>
