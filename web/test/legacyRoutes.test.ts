import { describe, expect, it } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { ROUTES, legacyRoutes } from '../src/router/index';

const Dummy = { render: () => null };

function router() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: ROUTES.start, component: Dummy },
      ...legacyRoutes,
      { path: '/:itemId', name: ROUTES.standard, component: Dummy },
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
