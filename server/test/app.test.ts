import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { PRESETS, defaultConfig, type ConfigDocument, type ViewerConfig } from '@axon-viewer/shared';
import { parseGoogleFontsMetadata } from '../src/fonts';
import { buildApp } from '../src/app';
import type { Env } from '../src/env';

let dir: string;
let app: FastifyInstance;

const env = (dataDir: string): Env => ({
  adminUser: 'admin',
  adminPassword: 'password',
  jwtSecret: 'test-secret-test-secret-test-secret',
  port: 0,
  dataDir,
  webDist: join(dataDir, 'kein-frontend'),
});

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'axon-viewer-'));
  app = await buildApp({ env: env(dir) });
});

afterEach(async () => {
  await app.close();
  rmSync(dir, { recursive: true, force: true });
});

async function login(): Promise<string> {
  const res = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { username: 'admin', password: 'password' } });
  expect(res.statusCode).toBe(200);
  return res.json<{ token: string }>().token;
}

function filled(): ViewerConfig {
  const cfg = defaultConfig();
  cfg.server = {
    baseUrl: 'https://rc.test.dti.neoception.dev/',
    idDomain: 'https://viewer-rc.test.dti.neoception.dev/',
    testItemId: 'VNDP77EV202504291',
  };
  return cfg;
}

function multipart(field: string, filename: string, type: string, body: Buffer) {
  const boundary = '----axonviewertest';
  const head = `--${boundary}\r\nContent-Disposition: form-data; name="${field}"; filename="${filename}"\r\nContent-Type: ${type}\r\n\r\n`;
  const payload = Buffer.concat([Buffer.from(head), body, Buffer.from(`\r\n--${boundary}--\r\n`)]);
  return { payload, headers: { 'content-type': `multipart/form-data; boundary=${boundary}` } };
}

describe('Anmeldung', () => {
  it('nimmt den Zugang aus .env an und gibt ein Token', async () => {
    const token = await login();
    expect(token.split('.')).toHaveLength(3);
  });

  it('weist ein falsches Passwort mit 401 ab', async () => {
    const res = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { username: 'admin', password: 'falsch' } });
    expect(res.statusCode).toBe(401);
  });

  it('schützt die Verwaltung', async () => {
    expect((await app.inject({ method: 'GET', url: '/api/admin/config' })).statusCode).toBe(401);
    const fremd = await app.inject({ method: 'GET', url: '/api/admin/config', headers: { authorization: 'Bearer abc.def.ghi' } });
    expect(fremd.statusCode).toBe(401);
  });
});

describe('Konfiguration', () => {
  it('liefert ohne Veröffentlichung keine öffentliche Fassung', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/config' });
    expect(res.json()).toEqual({ config: null, publishedAt: null });
  });

  it('speichert den Entwurf, ohne ihn zu veröffentlichen', async () => {
    const auth = { authorization: `Bearer ${await login()}` };
    const put = await app.inject({ method: 'PUT', url: '/api/admin/config', headers: auth, payload: filled() });
    expect(put.statusCode).toBe(200);
    expect(put.json<ConfigDocument>().draft.server.baseUrl).toBe('https://rc.test.dti.neoception.dev/');
    expect((await app.inject({ method: 'GET', url: '/api/config' })).json().config).toBeNull();
  });

  it('veröffentlicht, und die öffentliche Fassung folgt', async () => {
    const auth = { authorization: `Bearer ${await login()}` };
    await app.inject({ method: 'PUT', url: '/api/admin/config', headers: auth, payload: filled() });
    const pub = await app.inject({ method: 'POST', url: '/api/admin/publish', headers: auth });
    expect(pub.statusCode).toBe(200);
    const open = (await app.inject({ method: 'GET', url: '/api/config' })).json<{ config: ViewerConfig }>();
    expect(open.config.server.idDomain).toBe('https://viewer-rc.test.dti.neoception.dev/');
  });

  it('veröffentlicht nicht ohne Base URL', async () => {
    const auth = { authorization: `Bearer ${await login()}` };
    const pub = await app.inject({ method: 'POST', url: '/api/admin/publish', headers: auth });
    expect(pub.statusCode).toBe(422);
  });

  it('weist ungültige Werte ab', async () => {
    const auth = { authorization: `Bearer ${await login()}` };
    const cfg = filled();
    (cfg.branding as { primary: string }).primary = 'rot';
    const res = await app.inject({ method: 'PUT', url: '/api/admin/config', headers: auth, payload: cfg });
    expect(res.statusCode).toBe(400);
  });

  it('übernimmt keine Dateinamen aus dem Formular', async () => {
    const auth = { authorization: `Bearer ${await login()}` };
    const cfg = filled();
    cfg.branding.logo = '../../etwas.svg';
    const res = await app.inject({ method: 'PUT', url: '/api/admin/config', headers: auth, payload: cfg });
    expect(res.json<ConfigDocument>().draft.branding.logo).toBeNull();
  });
});

describe('Uploads', () => {
  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>');

  it('legt ein Logo ab und liefert es mit strenger CSP aus', async () => {
    const auth = { authorization: `Bearer ${await login()}` };
    const { payload, headers } = multipart('file', 'logo.svg', 'image/svg+xml', svg);
    const up = await app.inject({ method: 'POST', url: '/api/admin/uploads/logo', headers: { ...auth, ...headers }, payload });
    expect(up.statusCode).toBe(200);
    const name = up.json<ConfigDocument>().draft.branding.logo!;
    const get = await app.inject({ method: 'GET', url: `/api/uploads/${name}` });
    expect(get.statusCode).toBe(200);
    expect(get.headers['content-type']).toBe('image/svg+xml');
    expect(get.headers['content-security-policy']).toContain("default-src 'none'");
  });

  it('weist andere Dateitypen ab', async () => {
    const auth = { authorization: `Bearer ${await login()}` };
    const { payload, headers } = multipart('file', 'x.html', 'text/html', Buffer.from('<b>x</b>'));
    const up = await app.inject({ method: 'POST', url: '/api/admin/uploads/logo', headers: { ...auth, ...headers }, payload });
    expect(up.statusCode).toBe(415);
  });

  it('ersetzt ein Logo und räumt die alte Datei weg, solange sie nicht veröffentlicht ist', async () => {
    const auth = { authorization: `Bearer ${await login()}` };
    const send = async () => {
      const { payload, headers } = multipart('file', 'logo.svg', 'image/svg+xml', svg);
      return (await app.inject({ method: 'POST', url: '/api/admin/uploads/logo', headers: { ...auth, ...headers }, payload })).json<ConfigDocument>();
    };
    await send();
    await send();
    expect(readdirSync(join(dir, 'uploads'))).toHaveLength(1);
  });

  it('behält eine veröffentlichte Datei, auch wenn der Entwurf sie ersetzt', async () => {
    const auth = { authorization: `Bearer ${await login()}` };
    await app.inject({ method: 'PUT', url: '/api/admin/config', headers: auth, payload: filled() });
    const { payload, headers } = multipart('file', 'logo.svg', 'image/svg+xml', svg);
    await app.inject({ method: 'POST', url: '/api/admin/uploads/logo', headers: { ...auth, ...headers }, payload });
    await app.inject({ method: 'POST', url: '/api/admin/publish', headers: auth });
    await app.inject({ method: 'DELETE', url: '/api/admin/uploads/logo', headers: auth });
    expect(readdirSync(join(dir, 'uploads'))).toHaveLength(1);
    await app.inject({ method: 'POST', url: '/api/admin/publish', headers: auth });
    expect(readdirSync(join(dir, 'uploads'))).toHaveLength(0);
  });

  it('liefert keine Pfade außerhalb der Ablage', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/uploads/..%2Fconfig.json' });
    expect(res.statusCode).toBe(404);
  });
});

describe('Eigene Vorlagen', () => {
  const values = () => {
    const { preset: _p, logo: _l, logoDark: _d, favicon: _f, banner: _b, showBanner: _s, ...v } = defaultConfig().branding;
    return { ...v, primary: '#8A2BE2' };
  };

  it('legt an, überschreibt bei gleichem Namen und löscht', async () => {
    const auth = { authorization: `Bearer ${await login()}` };
    const a = await app.inject({ method: 'POST', url: '/api/admin/presets', headers: auth, payload: { name: 'Kunde A', values: values() } });
    expect(a.statusCode).toBe(200);
    const id = a.json<ConfigDocument>().presets[0]!.id;
    const b = await app.inject({ method: 'POST', url: '/api/admin/presets', headers: auth, payload: { name: 'kunde a', values: { ...values(), primary: '#112233' } } });
    const after = b.json<ConfigDocument>().presets;
    expect(after).toHaveLength(1);
    expect(after[0]).toMatchObject({ id, values: { primary: '#112233' } });
    const del = await app.inject({ method: 'DELETE', url: `/api/admin/presets/${id}`, headers: auth });
    expect(del.json<ConfigDocument>().presets).toHaveLength(0);
  });

  it('lässt mitgelieferte Vorlagen nicht löschen', async () => {
    const auth = { authorization: `Bearer ${await login()}` };
    const res = await app.inject({ method: 'DELETE', url: `/api/admin/presets/${PRESETS[0]!.id}`, headers: auth });
    expect(res.statusCode).toBe(400);
  });

  it('weist ungültige Werte ab und verlangt Anmeldung', async () => {
    expect((await app.inject({ method: 'POST', url: '/api/admin/presets', payload: { name: 'x', values: values() } })).statusCode).toBe(401);
    const auth = { authorization: `Bearer ${await login()}` };
    const res = await app.inject({ method: 'POST', url: '/api/admin/presets', headers: auth, payload: { name: 'x', values: { ...values(), primary: 'rot' } } });
    expect(res.statusCode).toBe(400);
  });
});

describe('Schriftliste', () => {
  it('liest die Google-Metadaten samt Schutzpräfix und behält nur aufrechte Gewichte', () => {
    const text = `)]}'\n${JSON.stringify({ familyMetadataList: [{ family: 'Playfair Display', category: 'Serif', fonts: { '400': {}, '400i': {}, '700': {} } }, { family: 'Bad&Name', fonts: { '400': {} } }] })}`;
    const fonts = parseGoogleFontsMetadata(text);
    expect(fonts.find((f) => f.family === 'Playfair Display')).toEqual({ family: 'Playfair Display', category: 'Serif', weights: ['400', '700'] });
    expect(fonts.some((f) => f.family === 'Bad&Name')).toBe(false);
    expect(fonts.some((f) => f.family === 'Arial')).toBe(true);
  });

  it('fällt ohne Netz auf die feste Liste zurück', async () => {
    const offline = await buildApp({ env: env(dir), fontSource: async () => { throw new Error('offline'); } });
    const token = (await offline.inject({ method: 'POST', url: '/api/auth/login', payload: { username: 'admin', password: 'password' } })).json<{ token: string }>().token;
    const res = await offline.inject({ method: 'GET', url: '/api/admin/fonts', headers: { authorization: `Bearer ${token}` } });
    expect(res.json()).toMatchObject({ complete: false });
    expect(res.json<{ fonts: { family: string }[] }>().fonts.map((f) => f.family)).toContain('Raleway');
    await offline.close();
  });
});

describe('Banner und ältere Daten', () => {
  it('nimmt ein Bannerbild an und behält es, wenn das Formular speichert', async () => {
    const auth = { authorization: `Bearer ${await login()}` };
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
    const { payload, headers } = multipart('file', 'banner.png', 'image/png', png);
    const up = await app.inject({ method: 'POST', url: '/api/admin/uploads/banner', headers: { ...auth, ...headers }, payload });
    const name = up.json<ConfigDocument>().draft.branding.banner;
    expect(name).toMatch(/^banner-/);
    const cfg = filled();
    const put = await app.inject({ method: 'PUT', url: '/api/admin/config', headers: auth, payload: cfg });
    expect(put.json<ConfigDocument>().draft.branding.banner).toBe(name);
  });

  it('liest eine Konfiguration der ersten Fassung ohne Handarbeit', async () => {
    await app.close();
    const old: Record<string, unknown> = { ...filled(), branding: { preset: 'axon', primary: '#00A587', hero: '#1C5DB3', bg: '#EFEFEF', text: '#1B1D26', link: '#00846D', font: 'Raleway', headingWeight: '700', radius: '0', buttonShape: 'pill', shadow: 'soft', logo: null, logoDark: null, favicon: null }, views: { standard: true, expert: true, poweredBy: true } };
    delete old.header;
    delete old.tiles;
    delete old.footer;
    writeFileSync(join(dir, 'config.json'), JSON.stringify({ draft: old, published: old, updatedAt: null, publishedAt: null }));
    app = await buildApp({ env: env(dir) });
    const res = await app.inject({ method: 'GET', url: '/api/config' });
    expect(res.statusCode).toBe(200);
    const cfg = res.json<{ config: ViewerConfig }>().config;
    expect(cfg.branding.headingFont).toBe('Raleway');
    expect(cfg.footer.poweredBy).toBe(true);
    expect(cfg.views).toEqual({ business: true, expert: true, dpp: false, default: 'business', loading: 'eager', layouts: { tiles: true, list: true, default: 'list' } });
  });
});
