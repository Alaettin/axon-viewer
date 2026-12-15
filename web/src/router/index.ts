import { createRouter, createWebHistory, type RouteLocationNormalized, type RouteRecordRaw } from 'vue-router';
import type { AuthStore } from '../di/authStore';
import { queryClient } from '../plugins/query';
import { ensurePublicConfig } from '../composables/usePublicConfig';
import { defaultConfig } from '@axon-viewer/shared';

export const ROUTES = {
  start: 'start',
  standard: 'standard',
  expert: 'expert',
  login: 'bo-login',
  server: 'bo-server',
  branding: 'bo-branding',
  views: 'bo-views',
  content: 'bo-content',
  footer: 'bo-footer',
} as const;

/**
 * Pfade des alten Viewers. Axon Core bildet Schalenkennung (/aas?itemId=) und Asset-ID (/at/)
 * aus der Viewer-Adresse, und diese Adressen stehen auf vorhandenen QR-Codes. Löst dieser Viewer
 * den alten ab, müssen sie weiter auf das Produkt führen.
 */
export const legacyRoutes: RouteRecordRaw[] = [
  {
    path: '/at/:itemId',
    redirect: (to) => ({ name: ROUTES.standard, params: { itemId: to.params.itemId }, query: to.query }),
  },
  {
    path: '/aas',
    redirect: (to) => {
      const { itemId, ...rest } = to.query;
      return typeof itemId === 'string' && itemId ? { name: ROUTES.standard, params: { itemId }, query: rest } : { path: '/' };
    },
  },
];

async function viewsEnabled() {
  try {
    const { config } = await ensurePublicConfig(queryClient);
    return (config ?? defaultConfig()).views;
  } catch {
    return defaultConfig().views;
  }
}

export function createAppRouter(auth: AuthStore) {
  const router = createRouter({
    history: createWebHistory(),
    scrollBehavior: (_to, _from, saved) => saved ?? { top: 0 },
    routes: [
      { path: '/', name: ROUTES.start, component: () => import('../pages/StartPage.vue') },
      {
        path: '/backoffice',
        component: () => import('../pages/backoffice/BackofficeLayout.vue'),
        meta: { requiresAuth: true },
        children: [
          { path: '', redirect: { name: ROUTES.server } },
          { path: 'aas-server', name: ROUTES.server, component: () => import('../pages/backoffice/ServerPage.vue') },
          { path: 'branding', name: ROUTES.branding, component: () => import('../pages/backoffice/BrandingPage.vue') },
          { path: 'ansichten', name: ROUTES.views, component: () => import('../pages/backoffice/ViewsPage.vue') },
          { path: 'inhalte', name: ROUTES.content, component: () => import('../pages/backoffice/ContentPage.vue') },
          { path: 'fusszeile', name: ROUTES.footer, component: () => import('../pages/backoffice/FooterPage.vue') },
        ],
      },
      { path: '/backoffice/login', name: ROUTES.login, component: () => import('../pages/backoffice/LoginPage.vue') },
      ...legacyRoutes,
      {
        path: '/:itemId',
        name: ROUTES.standard,
        component: () => import('../pages/StandardView.vue'),
        beforeEnter: async (to: RouteLocationNormalized) => {
          const v = await viewsEnabled();
          if (!v.standard && v.expert) return { name: ROUTES.expert, params: to.params, replace: true };
        },
      },
      {
        path: '/:itemId/experte',
        name: ROUTES.expert,
        component: () => import('../pages/ExpertView.vue'),
        beforeEnter: async (to: RouteLocationNormalized) => {
          const v = await viewsEnabled();
          if (!v.expert) return { name: ROUTES.standard, params: to.params, replace: true };
        },
      },
      { path: '/:pathMatch(.*)*', redirect: '/' },
    ],
  });

  router.beforeEach((to) => {
    if (to.matched.some((r) => r.meta.requiresAuth) && !auth.isAuthenticated.value) {
      return { name: ROUTES.login, query: { next: to.fullPath } };
    }
  });

  // Läuft die Sitzung ab, zurück zur Anmeldung
  return router;
}
