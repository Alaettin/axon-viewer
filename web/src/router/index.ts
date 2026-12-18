import { createRouter, createWebHistory, type LocationQuery, type RouteLocationNormalized, type RouteLocationRaw, type RouteRecordRaw } from 'vue-router';
import type { AuthStore } from '../di/authStore';
import { queryClient } from '../plugins/query';
import { ensurePublicConfig } from '../composables/usePublicConfig';
import { defaultConfig, type ViewKind, type ViewSettings } from '@axon-viewer/shared';

export const ROUTES = {
  start: 'start',
  /** /<ItemID>: die im Backoffice gewählte Standardansicht */
  product: 'product',
  business: 'business',
  expert: 'expert',
  dpp: 'dpp',
  login: 'bo-login',
  server: 'bo-server',
  branding: 'bo-branding',
  views: 'bo-views',
  head: 'bo-head',
  tiles: 'bo-tiles',
  icons: 'bo-icons',
  footer: 'bo-footer',
  dppConfig: 'bo-dpp',
  operations: 'bo-operations',
} as const;

/** AAS-ID als Adresse (ID-Domain + /aas?itemId=): führt auf das Produkt. */
const fromAasId = (query: LocationQuery): RouteLocationRaw => {
  const { itemId, ...rest } = query;
  return typeof itemId === 'string' && itemId ? { name: ROUTES.product, params: { itemId }, query: rest } : { path: '/' };
};

/** Kennung des Produktpasses als Adresse (ID-Domain + /dpp?itemId=): führt auf die DPP-Ansicht. */
const fromDppId = (query: LocationQuery): RouteLocationRaw => {
  const { itemId, ...rest } = query;
  return typeof itemId === 'string' && itemId ? { name: ROUTES.dpp, params: { itemId }, query: rest } : { path: '/' };
};

/**
 * Adressen aus den Kennungen von Axon Core. Asset-ID (ID-Domain + / + Item-ID) und AAS-ID
 * (ID-Domain + /aas?itemId=) stehen auf vorhandenen QR-Codes. Auf rc ist die ID-Domain
 * https://viewer-rc.test.dti.neoception.dev/at, daher auch die Formen mit /at.
 */
export const legacyRoutes: RouteRecordRaw[] = [
  { path: '/aas', redirect: (to) => fromAasId(to.query) },
  { path: '/at/aas', redirect: (to) => fromAasId(to.query) },
  { path: '/dpp', redirect: (to) => fromDppId(to.query) },
  { path: '/at/dpp', redirect: (to) => fromDppId(to.query) },
  {
    path: '/at/:itemId',
    redirect: (to) => ({ name: ROUTES.product, params: { itemId: to.params.itemId }, query: to.query }),
  },
];

/**
 * Welche Ansicht gezeigt wird: die ausdrücklich gewählte, sofern eingeschaltet, sonst die Standardansicht.
 * Eine abgeschaltete Standardansicht weist das Schema ab; zur Sicherheit greift dann die eingeschaltete.
 */
export function resolveView(requested: ViewKind | null, views: ViewSettings): ViewKind {
  if (requested && views[requested]) return requested;
  if (views[views.default]) return views.default;
  return views.business ? 'business' : views.expert ? 'expert' : 'dpp';
}

export async function viewsEnabled(): Promise<ViewSettings> {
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
          { path: 'verbindung', name: ROUTES.server, component: () => import('../pages/backoffice/ServerPage.vue') },
          { path: 'aas-server', redirect: { name: ROUTES.server } },
          { path: 'betrieb', name: ROUTES.operations, component: () => import('../pages/backoffice/OperationsPage.vue') },
          { path: 'branding', name: ROUTES.branding, component: () => import('../pages/backoffice/BrandingPage.vue') },
          { path: 'ansichten', name: ROUTES.views, component: () => import('../pages/backoffice/ViewsPage.vue') },
          { path: 'kopf', name: ROUTES.head, component: () => import('../pages/backoffice/HeadPage.vue') },
          { path: 'kacheln', name: ROUTES.tiles, component: () => import('../pages/backoffice/TilesPage.vue') },
          { path: 'symbole', name: ROUTES.icons, component: () => import('../pages/backoffice/IconsPage.vue') },
          // frühere Seite „Inhalte“ (bis Runde 4): Kopf, Kennzahlen und Kacheln
          { path: 'inhalte', redirect: { name: ROUTES.head } },
          { path: 'dpp', name: ROUTES.dppConfig, component: () => import('../pages/backoffice/DppPage.vue') },
          { path: 'fusszeile', name: ROUTES.footer, component: () => import('../pages/backoffice/FooterPage.vue') },
        ],
      },
      { path: '/backoffice/login', name: ROUTES.login, component: () => import('../pages/backoffice/LoginPage.vue') },
      ...legacyRoutes,
      {
        path: '/:itemId',
        name: ROUTES.product,
        component: () => import('../pages/ProductView.vue'),
        // Konfiguration vorab laden, damit die Seite nicht erst die falsche Ansicht zeigt
        beforeEnter: async () => {
          await viewsEnabled();
        },
      },
      {
        path: '/:itemId/business',
        name: ROUTES.business,
        component: () => import('../pages/StandardView.vue'),
        beforeEnter: async (to: RouteLocationNormalized) => {
          if (resolveView('business', await viewsEnabled()) !== 'business') return { name: ROUTES.product, params: to.params, query: to.query, replace: true };
        },
      },
      {
        path: '/:itemId/experte',
        name: ROUTES.expert,
        component: () => import('../pages/ExpertView.vue'),
        beforeEnter: async (to: RouteLocationNormalized) => {
          if (resolveView('expert', await viewsEnabled()) !== 'expert') return { name: ROUTES.product, params: to.params, query: to.query, replace: true };
        },
      },
      {
        path: '/:itemId/dpp',
        name: ROUTES.dpp,
        component: () => import('../pages/DppView.vue'),
        beforeEnter: async (to: RouteLocationNormalized) => {
          if (resolveView('dpp', await viewsEnabled()) !== 'dpp') return { name: ROUTES.product, params: to.params, query: to.query, replace: true };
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
