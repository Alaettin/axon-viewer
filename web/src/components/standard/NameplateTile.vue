<script setup lang="ts">
import { computed } from 'vue';
import type { RouteLocationRaw } from 'vue-router';
import { useI18n } from 'vue-i18n';
import TileHead from './TileHead.vue';
import icon from '../../assets/ds/icons/service.svg';
import type { Field } from '../../domain/standardModel';
import { useIsMobile } from '../../composables/useIsMobile';

const props = defineProps<{ fields: Field[]; allTo: RouteLocationRaw | null }>();
const { t } = useI18n();
const mobile = useIsMobile();
const shown = computed(() => (mobile.value ? props.fields.slice(0, 6) : props.fields.slice(0, 8)));
const label = (f: Field) => f.label ?? t(`standard.field.${f.key}`);
</script>

<template>
  <article class="tile np">
    <TileHead :icon="icon" tone="blue" :title="t('standard.nameplate.title')" :sub="t('standard.nameplate.sub')" :link-to="allTo" :link-text="t('standard.nameplate.all')" />
    <dl class="np__grid">
      <div v-for="f in shown" :key="f.key">
        <dt>{{ label(f) }}</dt>
        <dd>{{ f.value }}</dd>
      </div>
    </dl>
    <router-link v-if="allTo && mobile" :to="allTo" class="more-link">{{ t('standard.nameplate.all') }}</router-link>
  </article>
</template>

<style scoped>
.np {
  padding: 32px;
  display: flex;
  flex-direction: column;
  gap: 28px;
}
.np__grid {
  margin: 0;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 28px 24px;
}
dt {
  font-size: 13px;
  color: #43454f;
}
dd {
  margin: 6px 0 0;
  font-size: 18px;
  font-weight: 700;
  overflow-wrap: anywhere;
}
@media (max-width: 1099px) {
  .np__grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 759px) {
  .np {
    padding: 22px 20px;
    gap: 16px;
  }
  .np__grid {
    gap: 16px 12px;
  }
  dd {
    margin-top: 4px;
    font-size: 16px;
  }
}
</style>
