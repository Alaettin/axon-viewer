<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue';
import { onBeforeRouteLeave, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import {
  mdiCardAccountDetailsOutline,
  mdiCogOutline,
  mdiEyeOutline,
  mdiLanConnect,
  mdiPageLayoutFooter,
  mdiPageLayoutHeader,
  mdiPaletteOutline,
  mdiShapeOutline,
  mdiViewGridOutline,
} from '@mdi/js';
import type { ViewerConfig } from '@axon-viewer/shared';
import axonLogo from '../../assets/ds/axon-logo.svg';
import AvButton from '../../components/ds/AvButton.vue';
import SaveBar from '../../components/backoffice/SaveBar.vue';
import LangSwitch from '../../components/viewer/LangSwitch.vue';
import { useAdminStore, useAuthStore } from '../../di/inject';
import { confirmDialog } from '../../composables/useConfirm';
import { ROUTES } from '../../router';

const { t } = useI18n();
const router = useRouter();
const auth = useAuthStore();
const admin = useAdminStore();

onMounted(() => {
  if (!admin.draft.value) void admin.load();
});

const initials = computed(() => (auth.user.value?.name ?? '?').slice(0, 2).toUpperCase());

/* Ungespeicherte Änderungen gehen beim Verlassen nicht still verloren */
function onUnload(e: BeforeUnloadEvent) {
  if (admin.changes.value > 0) e.preventDefault();
}
onMounted(() => window.addEventListener('beforeunload', onUnload));
onBeforeUnmount(() => window.removeEventListener('beforeunload', onUnload));
onBeforeRouteLeave(async () => {
  if (admin.changes.value === 0) return true;
  const ok = await confirmDialog({
    title: t('backoffice.save.leaveTitle'),
    text: t('backoffice.save.discardText', { n: admin.changes.value }, admin.changes.value),
    confirmLabel: t('backoffice.save.discard'),
    cancelLabel: t('backoffice.save.stay'),
    danger: true,
  });
  if (ok) admin.discard();
  return ok;
});

async function logout() {
  // erst die Seite verlassen (fragt bei Änderungen nach), dann abmelden
  const left = await router.push({ name: ROUTES.login });
  if (left) return;
  auth.logout();
}

interface NavItem {
  label: string;
  route: string;
  icon: string;
  /** Bereiche der Konfiguration, die diese Seite bearbeitet */
  sections: (keyof ViewerConfig)[];
}
/** Unterseiten nach Themen gruppiert */
const navGroups: { id: string; items: NavItem[] }[] = [
  {
    id: 'design',
    items: [
      { label: 'backoffice.nav.branding', route: ROUTES.branding, icon: mdiPaletteOutline, sections: ['branding'] },
      { label: 'backoffice.nav.icons', route: ROUTES.icons, icon: mdiShapeOutline, sections: ['icons'] },
    ],
  },
  {
    id: 'content',
    items: [
      { label: 'backoffice.nav.head', route: ROUTES.head, icon: mdiPageLayoutHeader, sections: ['header'] },
      { label: 'backoffice.nav.tiles', route: ROUTES.tiles, icon: mdiViewGridOutline, sections: ['tiles', 'tileVariants', 'sectionHead'] },
      { label: 'backoffice.nav.footer', route: ROUTES.footer, icon: mdiPageLayoutFooter, sections: ['footer'] },
    ],
  },
  {
    id: 'views',
    items: [
      { label: 'backoffice.nav.views', route: ROUTES.views, icon: mdiEyeOutline, sections: ['views'] },
      { label: 'backoffice.nav.dpp', route: ROUTES.dppConfig, icon: mdiCardAccountDetailsOutline, sections: ['dpp'] },
    ],
  },
  {
    id: 'system',
    items: [
      { label: 'backoffice.nav.server', route: ROUTES.server, icon: mdiLanConnect, sections: ['server'] },
      { label: 'backoffice.nav.operations', route: ROUTES.operations, icon: mdiCogOutline, sections: ['developer', 'pocBanner'] },
    ],
  },
];
const changed = (n: NavItem) => n.sections.some((k) => admin.sections.value.has(k));
</script>

<template>
  <div class="bo">
    <header class="bo__header">
      <div class="bo__header-inner">
        <router-link to="/" :aria-label="t('backoffice.openViewer')"><img :src="axonLogo" alt="AXON Neoception" class="bo__logo" /></router-link>
        <span class="bo__tag">{{ t('backoffice.title') }}</span>
        <LangSwitch class="bo__lang" />
        <span class="bo__who">{{ t('backoffice.user') }}</span>
        <span class="bo__name">{{ auth.user.value?.name }}</span>
        <span aria-hidden="true" class="bo__avatar">{{ initials }}</span>
        <button type="button" class="bo__logout" @click="logout">{{ t('backoffice.logout') }}</button>
      </div>
    </header>

    <div class="bo__body">
      <nav :aria-label="t('backoffice.title')" class="bo__nav">
        <div v-for="g in navGroups" :key="g.id" class="bo__group" :data-test="`nav-${g.id}`">
          <span :id="`nav-group-${g.id}`" class="bo__section">{{ t(`backoffice.nav.group.${g.id}`) }}</span>
          <ul class="bo__list" :aria-labelledby="`nav-group-${g.id}`">
            <li v-for="n in g.items" :key="n.label">
              <router-link :to="{ name: n.route }" class="nav" active-class="is-active">
                <svg class="nav__icon" viewBox="0 0 24 24" aria-hidden="true"><path :d="n.icon" /></svg>
                <span class="nav__label">{{ t(n.label) }}</span>
                <span v-if="changed(n)" class="nav__dot" data-test="nav-changed" :title="t('backoffice.save.pageChanged')"><span class="sr">{{ t('backoffice.save.pageChanged') }}</span></span>
              </router-link>
            </li>
          </ul>
        </div>
      </nav>

      <main class="bo__main">
        <router-view v-if="admin.draft.value" />
        <div v-else-if="admin.error.value" class="bo__state">
          <p>{{ admin.error.value }}</p>
          <AvButton size="sm" @click="admin.load()">{{ t('common.retry') }}</AvButton>
        </div>
        <v-progress-linear v-else indeterminate color="primary" height="3" />
      </main>
    </div>
    <SaveBar v-if="admin.draft.value" />
  </div>
</template>

<style scoped>
.bo {
  /* füllt die Höhe unter der Hinweisleiste; v-application__wrap ist eine Spalte mit 100dvh */
  flex: 1 0 auto;
  display: flex;
  flex-direction: column;
  background: #efefef;
}
.bo__header {
  background: #ffffff;
  border-bottom: 1px solid #e3e4e7;
}
.bo__header-inner {
  padding: 0 24px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 20px;
  min-height: 68px;
}
.bo__logo {
  height: 18px;
  width: auto;
  display: block;
}
.bo__tag {
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #ffffff;
  background: #1b1d26;
  padding: 5px 10px;
}
.bo__lang {
  margin-left: auto;
}
.bo__who {
  font-size: 14px;
  color: #43454f;
}
.bo__name {
  font-size: 15px;
  font-weight: 700;
}
.bo__avatar {
  width: 36px;
  height: 36px;
  border-radius: 999px;
  background: #e5f6f2;
  color: #00846d;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  font-weight: 700;
}
.bo__logout {
  all: unset;
  cursor: pointer;
  font-size: 14px;
  font-weight: 600;
  color: #00846d;
}
.bo__logout:hover {
  color: #006353;
}
.bo__logout:focus-visible {
  outline: 2px solid #1c5db3;
  outline-offset: 2px;
}
.bo__body {
  display: flex;
  flex-wrap: wrap;
  align-items: stretch;
  flex: 1 0 auto;
}
.bo__nav {
  flex: 1 1 220px;
  max-width: 248px;
  background: #ffffff;
  border-right: 1px solid #e3e4e7;
  padding: 8px 12px 24px;
  display: flex;
  flex-direction: column;
}
.bo__group {
  display: flex;
  flex-direction: column;
}
.bo__section {
  padding: 24px 12px 8px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: #8a8d96;
}
.bo__list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.nav {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 40px;
  padding: 0 12px;
  border-radius: 6px;
  font-size: 14px;
  font-weight: 500;
  text-decoration: none;
  color: #43454f;
}
.nav__icon {
  flex: none;
  width: 20px;
  height: 20px;
  fill: #8a8d96;
}
.nav__label {
  flex: 1;
}
.nav__dot {
  flex: none;
  width: 8px;
  height: 8px;
  border-radius: 999px;
  background: #f5a400;
}
a.nav:hover {
  background: #f4f5f6;
  color: #1b1d26;
}
a.nav:hover .nav__icon {
  fill: #43454f;
}
.nav.is-active {
  background: #e5f6f2;
  color: #1b1d26;
  font-weight: 700;
}
.nav.is-active::before {
  content: '';
  position: absolute;
  left: 0;
  top: 8px;
  bottom: 8px;
  width: 3px;
  border-radius: 2px;
  background: #00a587;
}
.nav.is-active .nav__icon {
  fill: #00846d;
}
.nav:focus-visible {
  outline: 2px solid #1c5db3;
  outline-offset: -2px;
}
.bo__main {
  flex: 999 1 640px;
  min-width: 0;
  /* unten Platz für die Speicherleiste */
  padding: 28px 32px 120px;
  display: flex;
  flex-direction: column;
  gap: 24px;
}
.bo__state {
  display: flex;
  flex-direction: column;
  gap: 12px;
  align-items: flex-start;
  color: #c93c3c;
}
@media (max-width: 759px) {
  /* Mobil eine waagrecht scrollbare Reihe ohne Gruppentitel */
  .bo__nav {
    max-width: none;
    flex-basis: 100%;
    flex-direction: row;
    overflow-x: auto;
    padding: 8px 12px;
    border-right: none;
    border-bottom: 1px solid #e3e4e7;
  }
  .bo__group {
    flex-direction: row;
  }
  .bo__section {
    display: none;
  }
  .bo__list {
    flex-direction: row;
  }
  .nav {
    white-space: nowrap;
  }
  .nav.is-active::before {
    left: 12px;
    right: 12px;
    top: auto;
    bottom: 0;
    width: auto;
    height: 3px;
  }
  .bo__main {
    padding: 20px 20px 140px;
  }
}
</style>
