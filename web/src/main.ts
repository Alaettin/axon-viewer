import { createApp, watch } from 'vue';
import { VueQueryPlugin } from '@tanstack/vue-query';
import App from './App.vue';
import { vuetify } from './plugins/vuetify';
import { i18n } from './plugins/i18n';
import { queryClient } from './plugins/query';
import { createAppRouter, ROUTES } from './router';
import { createDevAuthStore } from './stores/devAuthStore';
import { createAdminStore } from './stores/adminStore';
import { provideStores } from './di/inject';
import './styles/app.css';

const auth = createDevAuthStore();
const admin = createAdminStore(auth);
const router = createAppRouter(auth);

// Abgelaufene oder verworfene Sitzung: aus dem Backoffice zur Anmeldung
watch(auth.isAuthenticated, (ok) => {
  const current = router.currentRoute.value;
  if (!ok && current.matched.some((r) => r.meta.requiresAuth)) {
    void router.replace({ name: ROUTES.login, query: { next: current.fullPath } });
  }
});

document.documentElement.lang = i18n.global.locale.value;

const app = createApp(App);
app.use(vuetify).use(i18n).use(router).use(VueQueryPlugin, { queryClient });
provideStores(app, { auth, admin });
app.mount('#app');
