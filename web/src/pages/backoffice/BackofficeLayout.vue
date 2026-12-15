<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import axonLogo from '../../assets/ds/axon-logo.svg';
import AvButton from '../../components/ds/AvButton.vue';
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

const viewerNav = [
  { label: 'backoffice.nav.tenants', soon: true },
  { label: 'backoffice.nav.branding', to: { name: ROUTES.branding } },
  { label: 'backoffice.nav.views', to: { name: ROUTES.views } },
  { label: 'backoffice.nav.server', to: { name: ROUTES.server } },
  { label: 'backoffice.nav.domains', soon: true },
];
const adminNav = [
  { label: 'backoffice.nav.users', soon: true },
  { label: 'backoffice.nav.versions', soon: true },
];
</script>

<template>
  <div class="bo">
    <header class="bo__header">
      <div class="bo__header-inner">
        <router-link to="/" :aria-label="t('backoffice.openViewer')"><img :src="axonLogo" alt="AXON Neoception" class="bo__logo" /></router-link>
        <span class="bo__tag">{{ t('backoffice.title') }}</span>
        <span class="bo__who">{{ t('backoffice.user') }}</span>
        <span class="bo__name">{{ auth.user.value?.name }}</span>
        <span aria-hidden="true" class="bo__avatar">{{ initials }}</span>
        <button type="button" class="bo__logout" @click="logout">{{ t('backoffice.logout') }}</button>
      </div>
    </header>

    <div class="bo__body">
      <nav :aria-label="t('backoffice.title')" class="bo__nav">
        <span class="bo__section">{{ t('backoffice.viewer') }}</span>
        <template v-for="n in viewerNav" :key="n.label">
          <router-link v-if="n.to" :to="n.to" class="nav" active-class="is-active">{{ t(n.label) }}</router-link>
          <span v-else class="nav is-soon" aria-disabled="true">{{ t(n.label) }}<span class="nav__soon">{{ t('backoffice.soon') }}</span></span>
        </template>
        <span class="bo__section is-later">{{ t('backoffice.admin') }}</span>
        <span v-for="n in adminNav" :key="n.label" class="nav is-soon" aria-disabled="true">{{ t(n.label) }}<span class="nav__soon">{{ t('backoffice.soon') }}</span></span>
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
  min-height: 100vh;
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
  height: 32px;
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
.bo__who {
  margin-left: auto;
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
  min-height: calc(100vh - 69px);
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
.bo__section {
  padding: 0 16px 8px;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #5c5f6b;
}
.bo__section.is-later {
  padding-top: 20px;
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
.nav.is-soon {
  color: #82848f;
  cursor: default;
}
.nav__soon {
  font-size: 11px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #82848f;
  border: 1px dashed #cbccd2;
  border-radius: 999px;
  padding: 1px 8px;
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
