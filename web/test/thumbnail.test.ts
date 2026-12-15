import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAasApi } from '../src/api/aasApi';

const api = createAasApi({
  baseUrl: 'https://rc.test.dti.neoception.dev/',
  aasIdTemplate: 'https://viewer-rc.test.dti.neoception.dev/aas?itemId={itemId}',
});

function answer(status: number, body: BodyInit | null, type?: string) {
  const fetchMock = vi.fn(async (_url: string) => new Response(body, { status, headers: type ? { 'content-type': type } : {} }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => vi.unstubAllGlobals());

describe('Vorschaubild der Schale', () => {
  it('liefert ein Bild als Blob über /asset-information/thumbnail', async () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
    const f = answer(200, png, 'image/png');
    const blob = await api.thumbnail('VNDP77EV202504291');
    expect(blob?.type).toBe('image/png');
    expect(blob?.size).toBe(png.length);
    expect(String(f.mock.calls[0]?.[0])).toMatch(/\/shells\/[A-Za-z0-9_-]+\/asset-information\/thumbnail$/);
  });

  it('wertet 204 ohne Inhalt als kein Bild, wie rc es trotz defaultThumbnail liefert', async () => {
    answer(204, null);
    expect(await api.thumbnail('VNDP77EV202504291')).toBeNull();
  });

  it('wertet einen leeren Body trotz Bild-Inhaltstyp als kein Bild', async () => {
    answer(200, new Uint8Array(0), 'image/png');
    expect(await api.thumbnail('VNDP77EV202504291')).toBeNull();
  });

  it('nimmt keinen Inhalt an, der kein Bild ist', async () => {
    answer(200, '{"x":1}', 'application/json');
    expect(await api.thumbnail('VNDP77EV202504291')).toBeNull();
  });

  it('wertet 404 als kein Bild, echte Ausfälle bleiben Fehler', async () => {
    answer(404, '{}', 'application/json');
    expect(await api.thumbnail('VNDP77EV202504291')).toBeNull();
    answer(500, '{}', 'application/json');
    await expect(api.thumbnail('VNDP77EV202504291')).rejects.toThrow('HTTP 500');
  });
});
