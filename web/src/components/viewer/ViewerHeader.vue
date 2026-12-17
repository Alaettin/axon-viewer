<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import ViewerLogo from './ViewerLogo.vue';
import LangSwitch from './LangSwitch.vue';
import AvBadge from '../ds/AvBadge.vue';
import { usePublicConfig } from '../../composables/usePublicConfig';
import { useIsMobile } from '../../composables/useIsMobile';
import { ROUTES } from '../../router';
import type { ViewKind } from '@axon-viewer/shared';

const props = defineProps<{
  active?: ViewKind;
  itemId?: string;
  /** Experten-Kopf: Base URL und Erreichbarkeit */
  baseUrl?: string;
  online?: boolean | null;
}>();

const { t } = useI18n();
const mobile = useIsMobile();
const { config } = usePublicConfig();
const views = computed(() => config.value.views);
const showNav = computed(() => !!props.itemId && views.value.business && views.value.expert);
</script>

<template>
  <!-- Desktop -->
  <header v-if="!mobile" class="vh">
    <div class="vh__inner" :class="{ 'is-expert': active === 'expert' }">
      <ViewerLogo :height="active === 'expert' ? 34 : 36" />
      <nav v-if="showNav" :aria-label="t('common.views')" class="seg-group">
        <router-link class="seg" :to="{ name: ROUTES.business, params: { itemId } }" :aria-current="active === 'business' ? 'page' : undefined">{{ t('common.business') }}</router-link>
        <router-link class="seg" :to="{ name: ROUTES.expert, params: { itemId } }" :aria-current="active === 'expert' ? 'page' : undefined">{{ t('common.expert') }}</router-link>
      </nav>
      <template v-if="active === 'expert' && baseUrl">
        <span class="mono vh__base">{{ baseUrl }}</span>
        <AvBadge v-if="online !== null" :tone="online ? 'success' : 'critical'" dot>{{ online ? t('common.online') : t('common.offline') }}</AvBadge>
      </template>
      <LangSwitch class="vh__lang" />
    </div>
  </header>

  <!-- Mobil -->
  <template v-else>
    <header class="vhm" :class="{ 'has-line': active !== 'expert' || !showNav }">
      <ViewerLogo :height="30" />
      <AvBadge v-if="active === 'expert' && online !== null && online !== undefined" :tone="online ? 'success' : 'critical'" dot>{{ online ? t('common.online') : t('common.offline') }}</AvBadge>
      <div class="vhm__end">
        <LangSwitch />
      </div>
    </header>
    <nav v-if="showNav" :aria-label="t('common.views')" class="vhm__nav" :class="{ 'is-expert': active === 'expert' }">
      <div class="seg-group">
        <router-link class="seg" :to="{ name: ROUTES.business, params: { itemId } }" :aria-current="active === 'business' ? 'page' : undefined">{{ t('common.business') }}</router-link>
        <router-link class="seg" :to="{ name: ROUTES.expert, params: { itemId } }" :aria-current="active === 'expert' ? 'page' : undefined">{{ t('common.expert') }}</router-link>
      </div>
    </nav>
  </template>
</template>

<style scoped>
.vh {
  background: #ffffff;
  border-bottom: 1px solid #e3e4e7;
  position: sticky;
  top: 0;
  z-index: 10;
}
.vh__inner {
  max-width: 1440px;
  margin: 0 auto;
  padding: 0 32px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 32px;
  min-height: 76px;
}
.vh__inner.is-expert {
  max-width: 1600px;
  padding: 0 24px;
  gap: 24px;
  min-height: 72px;
}
/* Ohne Suchfeld rückt der erste Block rechts an den Rand: im Experten die Base URL, sonst die Sprache */
.vh__base {
  font-size: 12px;
  color: #43454f;
  margin-left: auto;
}
.vh__base ~ .vh__lang {
  margin-left: 0;
}
.vh__lang {
  margin-left: auto;
}

.vhm {
  background: #ffffff;
  padding: 12px 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.vhm__end {
  display: flex;
  align-items: center;
  gap: 10px;
}
.vhm.has-line {
  border-bottom: 1px solid #e3e4e7;
}
.vhm__nav {
  background: #ffffff;
  padding: 0 20px 12px;
}
.vhm__nav.is-expert {
  border-bottom: 1px solid #e3e4e7;
}
.vhm__nav .seg {
  flex: 1 1 0;
  height: 40px;
}
</style>
