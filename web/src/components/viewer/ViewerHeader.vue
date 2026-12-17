<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import ViewerLogo from './ViewerLogo.vue';
import ScanDialog from './ScanDialog.vue';
import LangSwitch from './LangSwitch.vue';
import AvInput from '../ds/AvInput.vue';
import AvBadge from '../ds/AvBadge.vue';
import AvButton from '../ds/AvButton.vue';
import { usePublicConfig } from '../../composables/usePublicConfig';
import { useIsMobile } from '../../composables/useIsMobile';
import { itemIdFromInput } from '../../domain/itemIdInput';
import { ROUTES } from '../../router';
import type { ViewKind } from '@axon-viewer/shared';

const props = defineProps<{
  active?: ViewKind;
  itemId?: string;
  /** Experten-Kopf: Base URL und Erreichbarkeit statt Scannen */
  baseUrl?: string;
  online?: boolean | null;
}>();

const { t } = useI18n();
const router = useRouter();
const mobile = useIsMobile();
const { config } = usePublicConfig();
const views = computed(() => config.value.views);
const showNav = computed(() => !!props.itemId && views.value.business && views.value.expert);

const query = ref(props.active === 'expert' ? (props.itemId ?? '') : '');
watch(
  () => props.itemId,
  (id) => {
    if (props.active === 'expert') query.value = id ?? '';
  },
);

const scanOpen = ref(false);

function go(input: string) {
  const id = itemIdFromInput(input);
  if (!id) return;
  // Die Standardansicht bleibt unter /<ItemID>, die andere unter ihrem eigenen Pfad
  const active = props.active ?? views.value.default;
  const name = active === views.value.default ? ROUTES.product : active === 'expert' ? ROUTES.expert : ROUTES.business;
  void router.push({ name, params: { itemId: id } });
}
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
      <form class="vh__search" role="search" @submit.prevent="go(query)">
        <label for="av-search" class="sr">{{ active === 'expert' ? t('common.searchExpert') : t('common.searchLabel') }}</label>
        <AvInput id="av-search" v-model="query" :placeholder="t('common.search')" autocomplete="off" />
      </form>
      <template v-if="active === 'expert' && baseUrl">
        <span class="mono vh__base">{{ baseUrl }}</span>
        <AvBadge v-if="online !== null" :tone="online ? 'success' : 'critical'" dot>{{ online ? t('common.online') : t('common.offline') }}</AvBadge>
      </template>
      <LangSwitch />
    </div>
  </header>

  <!-- Mobil -->
  <template v-else>
    <header class="vhm" :class="{ 'has-line': active !== 'expert' || !showNav }">
      <ViewerLogo :height="30" />
      <AvBadge v-if="active === 'expert' && online !== null && online !== undefined" :tone="online ? 'success' : 'critical'" dot>{{ online ? t('common.online') : t('common.offline') }}</AvBadge>
      <div class="vhm__end">
        <LangSwitch />
        <AvButton v-if="active !== 'expert'" variant="outline" size="sm" @click="scanOpen = true">{{ t('common.scan') }}</AvButton>
      </div>
    </header>
    <nav v-if="showNav" :aria-label="t('common.views')" class="vhm__nav" :class="{ 'is-expert': active === 'expert' }">
      <div class="seg-group">
        <router-link class="seg" :to="{ name: ROUTES.business, params: { itemId } }" :aria-current="active === 'business' ? 'page' : undefined">{{ t('common.business') }}</router-link>
        <router-link class="seg" :to="{ name: ROUTES.expert, params: { itemId } }" :aria-current="active === 'expert' ? 'page' : undefined">{{ t('common.expert') }}</router-link>
      </div>
    </nav>
    <ScanDialog v-model="scanOpen" @found="go" />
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
.vh__search {
  flex: 1 1 280px;
  max-width: 420px;
  margin-left: auto;
}
.vh__inner.is-expert .vh__search {
  flex-basis: 260px;
}
.vh__base {
  font-size: 12px;
  color: #43454f;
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
