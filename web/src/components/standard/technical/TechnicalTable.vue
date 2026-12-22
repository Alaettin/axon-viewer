<script setup lang="ts">
/** Technische Daten, Variante „Tabelle“: alle Kennwerte durchsuchbar, nach Bereich filterbar, mit ECLASS-Kennung. */
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { mdiMagnify } from '@mdi/js';
import type { StandardModel } from '../../../domain/standardModel';

const props = defineProps<{ technical: NonNullable<StandardModel['technical']> }>();
const { t } = useI18n();
const PAGE = 12;
const query = ref('');
const group = ref<number | null>(null);
const expanded = ref(false);

/** „0173-1#02-BAG975#003“ → „BAG975“ */
const eclassCode = (irdi?: string) => (irdi ? (/#02-([A-Z0-9]{6})/.exec(irdi)?.[1] ?? irdi) : '');
const rows = computed(() => props.technical.groups.flatMap((g, gi) => g.items.map((f) => ({ ...f, gi, group: g.title }))));
const filtered = computed(() => {
  const q = query.value.trim().toLowerCase();
  return rows.value.filter((r) => (group.value === null || r.gi === group.value) && (!q || `${r.label} ${r.value} ${r.eclass ?? ''}`.toLowerCase().includes(q)));
});
const shown = computed(() => (expanded.value || query.value ? filtered.value : filtered.value.slice(0, PAGE)));
const hasEclass = computed(() => rows.value.some((r) => r.eclass));
</script>

<template>
  <div class="tt">
    <div class="tt__tools">
      <label class="tt__search">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiMagnify" /></svg>
        <input v-model="query" type="search" :placeholder="t('standard.technical.search')" :aria-label="t('standard.technical.search')" data-test="technical-search" />
      </label>
      <div v-if="technical.groups.length > 1" class="tt__chips" role="group" :aria-label="t('standard.technical.groupFilter')">
        <button type="button" :aria-pressed="group === null" @click="group = null">{{ t('standard.documents.all') }} {{ rows.length }}</button>
        <button v-for="(g, gi) in technical.groups" :key="gi" type="button" :aria-pressed="group === gi" @click="group = gi">{{ g.title }} {{ g.items.length }}</button>
      </div>
    </div>

    <table class="tt__table">
      <thead>
        <tr>
          <th scope="col">{{ t('standard.technical.feature') }}</th>
          <th scope="col">{{ t('standard.technical.value') }}</th>
          <th v-if="hasEclass" scope="col" class="tt__eclass">ECLASS</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(r, i) in shown" :key="i">
          <td>{{ r.label }}</td>
          <td class="tt__value">{{ r.value }}</td>
          <td v-if="hasEclass" class="tt__eclass mono" :title="r.eclass">{{ eclassCode(r.eclass) }}</td>
        </tr>
        <tr v-if="!shown.length">
          <td :colspan="hasEclass ? 3 : 2" class="tt__empty">{{ t('standard.technical.noMatch') }}</td>
        </tr>
      </tbody>
    </table>

    <button v-if="!query && filtered.length > PAGE" type="button" class="tt__more" :aria-expanded="expanded" @click="expanded = !expanded">
      {{ expanded ? t('standard.technical.fewer') : t('standard.technical.moreValues', { n: filtered.length - PAGE }) }}
    </button>
  </div>
</template>

<style scoped>
.tt {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.tt__tools {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 16px;
  align-items: center;
  justify-content: space-between;
}
.tt__search {
  order: 2;
  display: flex;
  align-items: center;
  gap: 8px;
  height: 44px;
  padding: 0 14px;
  border: 1px solid var(--av-line-strong);
  width: 280px;
  max-width: 100%;
  box-sizing: border-box;
}
.tt__search:focus-within {
  border-color: var(--av-primary);
}
.tt__search svg {
  width: 18px;
  height: 18px;
  fill: var(--av-muted);
  flex: none;
}
.tt__search input {
  all: unset;
  flex: 1;
  min-width: 0;
  font-size: 14px;
}
.tt__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.tt__chips button {
  all: unset;
  cursor: pointer;
  height: 36px;
  padding: 0 16px;
  display: inline-flex;
  align-items: center;
  border-radius: var(--av-button-radius);
  border: 1px solid var(--av-line-strong);
  font-size: 14px;
  font-weight: 600;
}
.tt__chips button[aria-pressed='true'] {
  background: var(--av-text);
  border-color: var(--av-text);
  color: #ffffff;
}
.tt__chips button:focus-visible {
  outline: 2px solid var(--av-hero);
  outline-offset: 2px;
}
.tt__table {
  width: calc(100% + 64px);
  margin: 0 -32px;
  border-collapse: collapse;
  font-size: calc(var(--av-base-size) - 1px);
}
.tt__table th {
  background: #f7f7f8;
  text-align: left;
  padding: 12px 16px;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--av-muted);
}
.tt__table td {
  padding: 12px 16px;
  border-bottom: 1px solid var(--av-line);
  overflow-wrap: anywhere;
}
.tt__table th:first-child,
.tt__table td:first-child {
  padding-left: 32px;
}
.tt__table th:last-child,
.tt__table td:last-child {
  padding-right: 32px;
}
.tt__value {
  font-weight: 600;
}
.tt__eclass {
  text-align: right !important;
  font-size: 13px;
  color: var(--av-muted);
  white-space: nowrap;
}
.tt__empty {
  color: var(--av-muted);
}
.tt__more {
  all: unset;
  cursor: pointer;
  align-self: flex-start;
  font-size: 14px;
  font-weight: 600;
  color: var(--av-link);
}
.tt__more:focus-visible {
  outline: 2px solid var(--av-hero);
  outline-offset: 3px;
}
@container tile (max-width: 600px) {
  .tt__search {
    order: 0;
    width: 100%;
  }
  .tt__table {
    width: calc(100% + 40px);
    margin: 0 -20px;
  }
  .tt__table thead {
    display: none;
  }
  .tt__table tr {
    display: grid;
    grid-template-columns: 1fr auto;
    border-bottom: 1px solid var(--av-line);
    padding: 10px 20px;
  }
  .tt__table td {
    border: 0;
    padding: 0 !important;
  }
  .tt__table td:first-child {
    grid-column: 1 / -1;
    font-size: 13px;
    color: var(--av-muted);
  }
}
</style>
