import { describe, expect, it } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { ROUTES, legacyRoutes, resolveView } from '../src/router/index';

const Dummy = { render: () => null };

function router() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: ROUTES.start, component: Dummy },
      ...legacyRoutes,
      { path: '/:itemId', name: ROUTES.product, component: Dummy },
    ],
  });
}

async function land(path: string) {
  const r = router();
  await r.push(path);
  return r.currentRoute.value.fullPath;
}

describe('Pfade des alten Viewers', () => {
  it('/at/<ItemID> führt auf das Produkt', async () => {
    expect(await land('/at/VNDP77EV202504291')).toBe('/VNDP77EV202504291');
  });

  it('/aas?itemId=<ItemID> führt auf das Produkt und behält weitere Parameter', async () => {
    expect(await land('/aas?itemId=VNDP77EV202504291')).toBe('/VNDP77EV202504291');
    expect(await land('/aas?itemId=A%20B&entwurf=1')).toBe('/A%20B?entwurf=1');
  });

  it('/at/aas?itemId=<ItemID> (AAS-ID auf rc) führt auf das Produkt, nicht auf die Item-ID „aas“', async () => {
    expect(await land('/at/aas?itemId=VNDP77EV202504291')).toBe('/VNDP77EV202504291');
  });

  it('/aas ohne Item-ID führt auf die Startseite', async () => {
    expect(await land('/aas')).toBe('/');
  });
});

describe('Standardansicht', () => {
  const views = (v: Partial<{ business: boolean; expert: boolean; default: 'business' | 'expert' }>) => ({ business: true, expert: true, default: 'business' as const, loading: 'eager' as const, layouts: { tiles: true, list: true, default: 'list' as const }, ...v });

  it('/<ItemID> zeigt die gewählte Standardansicht', () => {
    expect(resolveView(null, views({ default: 'expert' }))).toBe('expert');
    expect(resolveView(null, views({ default: 'business' }))).toBe('business');
  });

  it('ausdrücklicher Pfad gewinnt, solange die Ansicht eingeschaltet ist', () => {
    expect(resolveView('business', views({ default: 'expert' }))).toBe('business');
    expect(resolveView('expert', views({ expert: false }))).toBe('business');
  });
});
