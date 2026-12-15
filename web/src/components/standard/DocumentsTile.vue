<script setup lang="ts">
import { computed, ref } from 'vue';
import type { RouteLocationRaw } from 'vue-router';
import { useI18n } from 'vue-i18n';
import TileHead from './TileHead.vue';
import icon from '../../assets/ds/icons/documentation.svg';
import type { DocumentItem } from '../../domain/standardModel';
import { useIsMobile } from '../../composables/useIsMobile';

const props = defineProps<{ items: DocumentItem[]; allTo: RouteLocationRaw | null }>();
const { t } = useI18n();
const mobile = useIsMobile();
const expanded = ref(false);
const limit = computed(() => (mobile.value ? 3 : 4));
const shown = computed(() => (expanded.value ? props.items : props.items.slice(0, limit.value)));
const more = computed(() => props.items.length > limit.value);
</script>

<template>
  <article id="dokumente" class="tile docs">
    <TileHead :icon="icon" tone="violet" :title="t('standard.documents.title')" :sub="t('standard.documents.sub')" />
    <div class="docs__list">
      <component
        :is="d.href ? 'a' : 'div'"
        v-for="(d, i) in shown"
        :key="i"
        class="docs__row"
        :href="d.href ?? undefined"
        :target="d.href ? '_blank' : undefined"
        :rel="d.href ? 'noopener' : undefined"
      >
        <span class="mono docs__kind">{{ d.kind }}</span>
        <span class="docs__title">{{ d.title ?? t('standard.documents.untitled', { n: i + 1 }) }}</span>
        <span v-if="!mobile" class="docs__lang">{{ d.href ? d.languages : t('standard.documents.noFile') }}</span>
        <span v-else-if="d.href" class="docs__arrow" aria-hidden="true">→</span>
      </component>
    </div>
    <template v-if="more">
      <router-link v-if="allTo" :to="allTo" class="more-link">{{ t('standard.documents.all', { count: items.length }) }}</router-link>
      <button v-else-if="!expanded" type="button" class="more-link docs__more" @click="expanded = true">{{ t('standard.documents.all', { count: items.length }) }}</button>
    </template>
  </article>
</template>

<style scoped>
.docs {
  padding: 32px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.docs__list {
  display: flex;
  flex-direction: column;
}
.docs__row {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px 0;
  border-top: 1px solid #e3e4e7;
  text-decoration: none;
  color: #1b1d26;
}
.docs__row:last-child {
  border-bottom: 1px solid #e3e4e7;
}
a.docs__row:hover {
  color: #1b1d26;
}
a.docs__row:hover .docs__title {
  text-decoration: underline;
  text-underline-offset: 3px;
}
.docs__kind {
  font-size: 11px;
  font-weight: 600;
  color: var(--av-hero);
  background: var(--av-hero-tint);
  padding: 6px 8px;
  border-radius: 4px;
  min-width: 38px;
  text-align: center;
}
.docs__title {
  flex: 1 1 auto;
  font-size: 15px;
  font-weight: 600;
  min-width: 0;
  overflow-wrap: anywhere;
}
.docs__lang {
  font-size: 13px;
  color: #43454f;
  white-space: nowrap;
}
.docs__arrow {
  color: var(--av-link);
}
.docs__more {
  all: unset;
  cursor: pointer;
  color: var(--av-link);
  font-size: 15px;
  font-weight: 600;
}
@media (max-width: 759px) {
  .docs {
    padding: 22px 20px;
    gap: 12px;
  }
  .docs__row {
    gap: 12px;
    padding: 0;
    min-height: 48px;
  }
  .docs__row:last-child {
    border-bottom: none;
  }
}
</style>
