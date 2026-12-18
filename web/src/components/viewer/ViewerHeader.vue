<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { mdiCheck, mdiMenu } from '@mdi/js';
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
/** Alle Ansichten an einer Stelle; Desktop-Tabs und Mobilmenü lesen dieselbe Liste */
const entries = computed(() =>
  (
    [
      { kind: 'business', route: ROUTES.business, label: t('common.business') },
      { kind: 'expert', route: ROUTES.expert, label: t('common.expert') },
      { kind: 'dpp', route: ROUTES.dpp, label: t('common.dpp') },
    ] as const
  ).filter((e) => views.value[e.kind]),
);
const showNav = computed(() => !!props.itemId && entries.value.length > 1);

/* Mobil: Knopf links vom Logo öffnet die Auswahl unter der Kopfleiste */
const menuOpen = ref(false);
const wrap = ref<HTMLElement | null>(null);
const menuBtn = ref<HTMLButtonElement | null>(null);
const menu = ref<HTMLElement | null>(null);
function onPointer(e: PointerEvent) {
  if (wrap.value && !wrap.value.contains(e.target as Node)) menuOpen.value = false;
}
function onKey(e: KeyboardEvent) {
  if (e.key !== 'Escape') return;
  menuOpen.value = false;
  menuBtn.value?.focus();
}
watch(menuOpen, async (open) => {
  document.removeEventListener('pointerdown', onPointer);
  document.removeEventListener('keydown', onKey);
  if (!open) return;
  document.addEventListener('pointerdown', onPointer);
  document.addEventListener('keydown', onKey);
  await nextTick();
  menu.value?.querySelector<HTMLElement>('a')?.focus();
});
const route = useRoute();
watch(() => route.fullPath, () => (menuOpen.value = false));
watch(mobile, () => (menuOpen.value = false));
onBeforeUnmount(() => (menuOpen.value = false));
</script>

<template>
  <!-- Desktop -->
  <header v-if="!mobile" class="vh">
    <div class="vh__inner" :class="{ 'is-expert': active === 'expert' }">
      <ViewerLogo :height="active === 'expert' ? 34 : 36" :axon-height="27" />
      <nav v-if="showNav" :aria-label="t('common.views')" class="seg-group">
        <router-link v-for="e in entries" :key="e.kind" class="seg" :to="{ name: e.route, params: { itemId } }" :aria-current="active === e.kind ? 'page' : undefined">{{ e.label }}</router-link>
      </nav>
      <template v-if="active === 'expert' && baseUrl">
        <span class="mono vh__base">{{ baseUrl }}</span>
        <AvBadge v-if="online !== null" :tone="online ? 'success' : 'critical'" dot>{{ online ? t('common.online') : t('common.offline') }}</AvBadge>
      </template>
      <LangSwitch class="vh__lang" />
    </div>
  </header>

  <!-- Mobil -->
  <div v-else ref="wrap" class="vhm-wrap">
    <header class="vhm">
      <button
        v-if="showNav"
        ref="menuBtn"
        type="button"
        class="vhm__menu"
        :aria-label="t('common.chooseView')"
        :aria-expanded="menuOpen"
        aria-controls="vhm-views"
        data-test="view-menu-btn"
        @click="menuOpen = !menuOpen"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiMenu" /></svg>
      </button>
      <ViewerLogo :height="30" :axon-height="23" />
      <AvBadge v-if="active === 'expert' && online !== null && online !== undefined" :tone="online ? 'success' : 'critical'" dot>{{ online ? t('common.online') : t('common.offline') }}</AvBadge>
      <div class="vhm__end">
        <LangSwitch />
      </div>
    </header>
    <Transition name="vhm-drop">
      <nav v-if="showNav && menuOpen" id="vhm-views" ref="menu" :aria-label="t('common.views')" class="vhm__views" data-test="view-menu">
        <span class="vhm__views-title">{{ t('common.chooseView') }}</span>
        <router-link v-for="e in entries" :key="e.kind" class="vhm__view" :to="{ name: e.route, params: { itemId } }" :aria-current="active === e.kind ? 'page' : undefined" @click="menuOpen = false">
          <span>{{ e.label }}</span>
          <svg v-if="active === e.kind" viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiCheck" /></svg>
        </router-link>
      </nav>
    </Transition>
  </div>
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

.vhm-wrap {
  position: relative;
  z-index: 10;
}
.vhm {
  background: #ffffff;
  padding: 12px 20px;
  display: flex;
  align-items: center;
  gap: 12px;
  border-bottom: 1px solid #e3e4e7;
}
.vhm__menu {
  width: 40px;
  height: 40px;
  margin-left: -8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: #1b1d26;
  cursor: pointer;
}
.vhm__menu:hover,
.vhm__menu[aria-expanded='true'] {
  background: #efefef;
}
.vhm__menu:focus-visible {
  outline: 2px solid var(--av-primary, #00a587);
  outline-offset: 2px;
}
.vhm__menu svg {
  width: 24px;
  height: 24px;
  fill: currentColor;
}
.vhm__end {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 10px;
}
.vhm__views {
  position: absolute;
  top: 100%;
  left: 0;
  right: 0;
  background: #ffffff;
  border-bottom: 1px solid #e3e4e7;
  box-shadow: 0 12px 24px rgba(27, 29, 38, 0.12);
  padding: 8px 12px 12px;
  display: flex;
  flex-direction: column;
}
.vhm__views-title {
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #43454f;
  padding: 8px 8px 6px;
}
.vhm__view {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 48px;
  padding: 0 8px;
  border-radius: 8px;
  color: #1b1d26;
  text-decoration: none;
  font-size: 16px;
}
.vhm__view:hover {
  background: #efefef;
}
.vhm__view:focus-visible {
  outline: 2px solid var(--av-primary, #00a587);
  outline-offset: -2px;
}
.vhm__view[aria-current='page'] {
  font-weight: 700;
}
.vhm__view svg {
  width: 20px;
  height: 20px;
  fill: var(--av-primary, #00a587);
}
.vhm-drop-enter-active,
.vhm-drop-leave-active {
  transition: opacity 0.16s ease, transform 0.16s ease;
}
.vhm-drop-enter-from,
.vhm-drop-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}
@media (prefers-reduced-motion: reduce) {
  .vhm-drop-enter-active,
  .vhm-drop-leave-active {
    transition: none;
  }
}
</style>
