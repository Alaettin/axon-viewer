import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { defaultConfig, type ConfigDocument, type ViewerConfig } from '@axon-viewer/shared';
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
    aasIdTemplate: 'https://viewer-rc.test.dti.neoception.dev/aas?itemId={itemId}',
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
    expect(open.config.server.aasIdTemplate).toContain('{itemId}');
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
