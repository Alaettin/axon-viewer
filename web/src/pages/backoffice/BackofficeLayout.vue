<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import axonLogo from '../../assets/ds/axon-logo.svg';
import AvButton from '../../components/ds/AvButton.vue';
import LangSwitch from '../../components/viewer/LangSwitch.vue';
import { useAdminStore, useAuthStore } from '../../di/inject';
import { ROUTES } from '../../router';

const { t } = useI18n();
const router = useRouter();
const auth = useAuthStore();
const admin = useAdminStore();

onMounted(() => {
  if (!admin.draft.value) void admin.load();
});

const initials = computed(() => (auth.user.value?.name ?? '?').slice(0, 2).toUpperCase());

function logout() {
  auth.logout();
  void router.push({ name: ROUTES.login });
}

/** Unterseiten nach Themen gruppiert */
const navGroups = [
  {
    id: 'design',
    items: [
      { label: 'backoffice.nav.branding', to: { name: ROUTES.branding } },
      { label: 'backoffice.nav.icons', to: { name: ROUTES.icons } },
    ],
  },
  {
    id: 'content',
    items: [
      { label: 'backoffice.nav.head', to: { name: ROUTES.head } },
      { label: 'backoffice.nav.tiles', to: { name: ROUTES.tiles } },
      { label: 'backoffice.nav.footer', to: { name: ROUTES.footer } },
    ],
  },
  {
    id: 'views',
    items: [
      { label: 'backoffice.nav.views', to: { name: ROUTES.views } },
      { label: 'backoffice.nav.dpp', to: { name: ROUTES.dppConfig } },
    ],
  },
  { id: 'connection', items: [{ label: 'backoffice.nav.server', to: { name: ROUTES.server } }] },
];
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
            <li v-for="n in g.items" :key="n.label"><router-link :to="n.to" class="nav" active-class="is-active">{{ t(n.label) }}</router-link></li>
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
  max-width: 240px;
  background: #ffffff;
  border-right: 1px solid #e3e4e7;
  padding: 20px 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.bo__group {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.bo__group + .bo__group {
  margin-top: 18px;
}
.bo__list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.bo__section {
  padding: 0 16px 8px;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #5c5f6b;
}
.nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 40px;
  padding: 0 16px;
  font-size: 15px;
  text-decoration: none;
  color: #43454f;
}
a.nav:hover {
  background: #f6f7f8;
  color: #1b1d26;
}
.nav.is-active {
  background: #e5f6f2;
  color: #1b1d26;
  font-weight: 700;
}
.nav:focus-visible {
  outline: 2px solid #1c5db3;
  outline-offset: -2px;
}
.bo__main {
  flex: 999 1 640px;
  min-width: 0;
  padding: 28px 32px 64px;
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
  .bo__nav {
    max-width: none;
    flex-basis: 100%;
    border-right: none;
    border-bottom: 1px solid #e3e4e7;
  }
  .bo__main {
    padding: 20px;
  }
}
</style>
