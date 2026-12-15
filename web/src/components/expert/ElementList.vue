<script setup lang="ts">
/** Mobile Experten-Ansicht: Elemente eines Containers als Liste, Brotkrume statt Baum. */
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { Submodel, SubmodelElement } from '../../domain/aasTypes';
import { childrenOf, displayValue, isContainer } from '../../domain/aasHelpers';
import { BADGES, childrenWithPaths, countElements } from '../../domain/expertModel';

const props = defineProps<{
  submodels: Submodel[];
  /** geöffneter Container: kein Teilmodell = Ebene der Schale */
  sm: Submodel | null;
  containerPath: string;
  selectedPath: string | null;
}>();
const emit = defineEmits<{ open: [smId: string | null, path: string]; select: [smId: string, path: string] }>();
const { t, locale } = useI18n();

interface Row {
  key: string;
  badge: string;
  label: string;
  sub: string;
  container: boolean;
  selected: boolean;
  act: () => void;
}

function summary(el: SubmodelElement) {
  if (isContainer(el)) return t('expert.entries', { count: childrenOf(el).length });
  return displayValue(el, locale.value) ?? t('expert.noValue');
}

const rows = computed<Row[]>(() => {
  if (!props.sm) {
    return props.submodels.map((s) => ({
      key: s.id,
      badge: 'SM',
      label: s.idShort ?? s.id,
      sub: t('expert.entries', { count: countElements([s]) }),
      container: true,
      selected: false,
      act: () => emit('open', s.id, ''),
    }));
  }
  const sm = props.sm;
  return childrenWithPaths(sm, props.containerPath).map(({ el, path }) => {
    const container = isContainer(el) && childrenOf(el).length > 0;
    return {
      key: path,
      badge: BADGES[el.modelType] ?? el.modelType.slice(0, 4),
      label: el.idShort ?? path.match(/\[\d+\]$/)?.[0] ?? path,
      sub: summary(el),
      container,
      selected: path === props.selectedPath,
      act: () => (container ? emit('open', sm.id, path) : emit('select', sm.id, path)),
    };
  });
});

const crumbs = computed(() => {
  if (!props.sm) return [];
  const out: { label: string; path: string }[] = [{ label: props.sm.idShort ?? props.sm.id, path: '' }];
  if (props.containerPath) {
    let acc = '';
    for (const part of props.containerPath.match(/[^.[\]]+|\[\d+\]/g) ?? []) {
      acc = part.startsWith('[') ? `${acc}${part}` : acc ? `${acc}.${part}` : part;
      out.push({ label: part, path: acc });
    }
  }
  return out;
});
const title = computed(() => {
  if (!props.sm) return t('expert.counts', { sm: props.submodels.length, el: countElements(props.submodels) });
  return t('expert.submodelCount', { count: rows.value.length });
});
const semantic = computed(() => props.sm?.semanticId?.keys?.[0]?.value ?? '');
</script>

<template>
  <div class="crumbs mono">
    <template v-if="sm">
      <button type="button" class="crumbs__link" @click="emit('open', null, '')">{{ t('expert.back') }}</button>
      <template v-for="(c, i) in crumbs" :key="c.path">
        <span class="crumbs__sep">/</span>
        <span v-if="i === crumbs.length - 1" class="crumbs__current">{{ c.label }}</span>
        <button v-else type="button" class="crumbs__link" @click="emit('open', sm!.id, c.path)">{{ c.label }}</button>
      </template>
    </template>
    <span v-else class="crumbs__current">{{ t('expert.structure') }}</span>
  </div>

  <section :aria-label="sm ? t('expert.elementsOf', { name: crumbs.at(-1)?.label ?? '' }) : t('expert.tree')" class="list">
    <div class="list__head">
      <span class="list__title">{{ title }}</span>
      <span v-if="semantic" class="mono list__sem">{{ semantic }}</span>
    </div>
    <button v-for="r in rows" :key="r.key" type="button" class="el" :class="{ 'is-selected': r.selected }" @click="r.act">
      <span class="mono el__badge">{{ r.badge }}</span>
      <span class="el__text">
        <span class="mono el__label">{{ r.label }}</span>
        <span class="el__sub">{{ r.sub }}</span>
      </span>
      <span class="el__caret" aria-hidden="true">{{ r.container ? '→' : '' }}</span>
    </button>
  </section>
</template>

<style scoped>
.crumbs {
  padding: 16px 20px 8px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}
.crumbs__link {
  all: unset;
  cursor: pointer;
  font-weight: 600;
  color: var(--av-link);
}
.crumbs__link:focus-visible {
  outline: 2px solid #1c5db3;
  outline-offset: 2px;
}
.crumbs__sep {
  color: #82848f;
}
.crumbs__current {
  font-weight: 700;
}
.list {
  margin: 0 20px;
  background: #ffffff;
  box-shadow: 0 2px 6px rgba(27, 29, 38, 0.07);
}
.list__head {
  padding: 14px 16px;
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 12px;
}
.list__title {
  font-size: 15px;
  font-weight: 700;
  white-space: nowrap;
}
.list__sem {
  font-size: 11px;
  color: #5c5f6b;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.el {
  all: unset;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  min-height: 48px;
  padding: 8px 16px;
  border-top: 1px solid #e3e4e7;
  cursor: pointer;
  background: #ffffff;
}
.el.is-selected {
  background: var(--av-primary-tint);
}
.el:focus-visible {
  outline: 2px solid #1c5db3;
  outline-offset: -2px;
}
.el__badge {
  flex: 0 0 36px;
  text-align: center;
  font-size: 10px;
  font-weight: 700;
  padding: 2px 0;
  border-radius: 2px;
  color: var(--av-hero);
  background: var(--av-hero-tint);
}
.el__text {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.el__label {
  font-size: 13px;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.el.is-selected .el__label {
  font-weight: 700;
}
.el__sub {
  font-size: 12px;
  color: #43454f;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.el__caret {
  color: #43454f;
}
</style>
