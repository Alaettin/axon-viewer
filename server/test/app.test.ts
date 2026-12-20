import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { PRESETS, base64Url, defaultConfig, type AssetAdministrationShell, type ConfigDocument, type Submodel, type ViewerConfig } from '@axon-viewer/shared';
import { parseGoogleFontsMetadata } from '../src/fonts';
import { buildApp } from '../src/app';
import type { FetchImpl } from '../src/axonClient';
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

  it('Speichern macht die Fassung sofort öffentlich', async () => {
    const auth = { authorization: `Bearer ${await login()}` };
    const put = await app.inject({ method: 'PUT', url: '/api/admin/config', headers: auth, payload: filled() });
    expect(put.statusCode).toBe(200);
    const doc = put.json<ConfigDocument>();
    expect(doc.published).toEqual(doc.draft);
    expect(doc.publishedAt).not.toBeNull();
    const open = (await app.inject({ method: 'GET', url: '/api/config' })).json<{ config: ViewerConfig }>();
    expect(open.config.server.idDomain).toBe('https://viewer-rc.test.dti.neoception.dev/');
  });

  it('speichert nichts, was nicht veröffentlicht werden kann (ohne Base URL)', async () => {
    const auth = { authorization: `Bearer ${await login()}` };
    const res = await app.inject({ method: 'PUT', url: '/api/admin/config', headers: auth, payload: defaultConfig() });
    expect(res.statusCode).toBe(422);
    expect(res.json<{ issues: string[] }>().issues.length).toBeGreaterThan(0);
    expect((await app.inject({ method: 'GET', url: '/api/config' })).json().config).toBeNull();
  });

  it('kennt keinen eigenen Veröffentlichen-Aufruf mehr', async () => {
    const auth = { authorization: `Bearer ${await login()}` };
    expect((await app.inject({ method: 'POST', url: '/api/admin/publish', headers: auth })).statusCode).toBe(404);
  });

  it('weist ungültige Werte ab', async () => {
    const auth = { authorization: `Bearer ${await login()}` };
    const cfg = filled();
    (cfg.branding as { primary: string }).primary = 'rot';
    const res = await app.inject({ method: 'PUT', url: '/api/admin/config', headers: auth, payload: cfg });
    expect(res.statusCode).toBe(400);
  });

  it('weist Dateinamen ab, die nicht in der Ablage liegen', async () => {
    const auth = { authorization: `Bearer ${await login()}` };
    for (const logo of ['../../etwas.svg', 'logo-1-0123abcd.svg']) {
      const cfg = filled();
      cfg.branding.logo = logo;
      const res = await app.inject({ method: 'PUT', url: '/api/admin/config', headers: auth, payload: cfg });
      expect(res.statusCode).toBe(400);
    }
  });
});

describe('Uploads', () => {
  const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>');

  /** Legt eine Datei ab und gibt ihren Namen zurück */
  async function upload(auth: Record<string, string>, slot = 'logo') {
    const { payload, headers } = multipart('file', 'logo.svg', 'image/svg+xml', svg);
    const up = await app.inject({ method: 'POST', url: `/api/admin/uploads/${slot}`, headers: { ...auth, ...headers }, payload });
    expect(up.statusCode).toBe(200);
    return up.json<{ name: string }>().name;
  }

  it('legt ein Logo ab und liefert es mit strenger CSP aus', async () => {
    const auth = { authorization: `Bearer ${await login()}` };
    const name = await upload(auth);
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

  it('ändert beim Ablegen nichts an der Konfiguration, erst das Speichern übernimmt die Datei', async () => {
    const auth = { authorization: `Bearer ${await login()}` };
    await app.inject({ method: 'PUT', url: '/api/admin/config', headers: auth, payload: filled() });
    const name = await upload(auth);
    expect((await app.inject({ method: 'GET', url: '/api/config' })).json<{ config: ViewerConfig }>().config.branding.logo).toBeNull();
    const cfg = filled();
    cfg.branding.logo = name;
    const put = await app.inject({ method: 'PUT', url: '/api/admin/config', headers: auth, payload: cfg });
    expect(put.statusCode).toBe(200);
    expect((await app.inject({ method: 'GET', url: '/api/config' })).json<{ config: ViewerConfig }>().config.branding.logo).toBe(name);
  });

  it('nimmt eine Datei nur in ihrem eigenen Feld an', async () => {
    const auth = { authorization: `Bearer ${await login()}` };
    const name = await upload(auth, 'logo');
    const cfg = filled();
    cfg.branding.favicon = name;
    expect((await app.inject({ method: 'PUT', url: '/api/admin/config', headers: auth, payload: cfg })).statusCode).toBe(400);
  });

  it('räumt beim Speichern alte, nicht genutzte Dateien weg und schont frische', async () => {
    const auth = { authorization: `Bearer ${await login()}` };
    const used = await upload(auth);
    const stale = await upload(auth);
    const fresh = await upload(auth);
    const old = new Date(Date.now() - 2 * 60 * 60 * 1000);
    for (const n of [used, stale]) utimesSync(join(dir, 'uploads', n), old, old);
    const cfg = filled();
    cfg.branding.logo = used;
    await app.inject({ method: 'PUT', url: '/api/admin/config', headers: auth, payload: cfg });
    expect(readdirSync(join(dir, 'uploads')).sort()).toEqual([fresh, used].sort());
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
  it('nimmt ein Bannerbild an und behält es beim nächsten Speichern', async () => {
    const auth = { authorization: `Bearer ${await login()}` };
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
    const { payload, headers } = multipart('file', 'banner.png', 'image/png', png);
    const up = await app.inject({ method: 'POST', url: '/api/admin/uploads/banner', headers: { ...auth, ...headers }, payload });
    const name = up.json<{ name: string }>().name;
    expect(name).toMatch(/^banner-/);
    const cfg = filled();
    cfg.branding.banner = name;
    await app.inject({ method: 'PUT', url: '/api/admin/config', headers: auth, payload: cfg });
    cfg.branding.primary = '#112233';
    const put = await app.inject({ method: 'PUT', url: '/api/admin/config', headers: auth, payload: cfg });
    expect(put.json<ConfigDocument>().published!.branding.banner).toBe(name);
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

describe('DPP-API (EN 18222) und Swagger', () => {
  const fixture = JSON.parse(readFileSync(join(__dirname, '../../web/test/fixtures/pf-181363.json'), 'utf8')) as {
    shell: AssetAdministrationShell;
    submodels: Submodel[];
  };
  const AXON = 'https://axon.example.org';
  const DOMAIN = 'https://pefu.de';
  const PASS_ID = `${DOMAIN}/dpp?itemId=181363`;
  const PRODUCT_ID = `${DOMAIN}/181363`;
  const NAMEPLATE = 'https://admin-shell.io/idta/nameplate/3/0/Nameplate';
  const DPP_SM_ID = `${DOMAIN}/sm/DppMetadata?itemId=181363`;

  const prop = (idShort: string, value: string) => ({ modelType: 'Property', idShort, valueType: 'xs:string', value });
  const dppSubmodel: Submodel = {
    id: DPP_SM_ID,
    idShort: 'DppMetadata',
    semanticId: { type: 'ExternalReference', keys: [{ type: 'GlobalReference', value: 'https://admin-shell.io/idta/cds/dppMetadata/1' }] },
    submodelElements: [
      prop('digitalProductPassportId', 'https://example.org/dpp/4711?itemId=181363'),
      prop('uniqueProductIdentifier', PRODUCT_ID),
      prop('granularity', 'Batch'),
      prop('dppSchemaVersion', 'ENXXX:v1.0'),
      prop('dppStatus', 'Active'),
      prop('lastUpdate', '2025-08-22T03:12:00Z'),
      prop('economicOperatorId', 'gxx:ppp456789'),
      {
        modelType: 'SubmodelElementList',
        idShort: 'contentSpecificationIds',
        value: [{ modelType: 'Property', valueType: 'xs:string', value: '0173-1#01-AHF578#003' }],
      },
    ],
  };

  /** Attrappe von Axon Core aus dem Fixture; calls zählt die Aufrufe. */
  let calls: string[];
  const fakeAxon = (opts: { withDpp?: boolean; status?: number; dppSemanticId?: string; dppMissing?: boolean } = {}): FetchImpl => {
    const shell = structuredClone(fixture.shell);
    const submodels = [...fixture.submodels];
    if (opts.withDpp) {
      const referredSemanticId = opts.dppSemanticId ? { type: 'ExternalReference' as const, keys: [{ type: 'GlobalReference' as const, value: opts.dppSemanticId }] } : undefined;
      shell.submodels = [...(shell.submodels ?? []), { type: 'ModelReference', keys: [{ type: 'Submodel', value: DPP_SM_ID }], ...(referredSemanticId && { referredSemanticId }) }];
      // dppMissing: die Schale verweist auf DppMetadata, Axon kennt es aber nicht
      if (!opts.dppMissing) submodels.push(referredSemanticId ? { ...dppSubmodel, semanticId: referredSemanticId } : dppSubmodel);
    }
    const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
    return async (url) => {
      calls.push(url);
      if (opts.status) return json(opts.status, { Code: 1 });
      if (url === `${AXON}/shells/${base64Url(shell.id)}`) return json(200, shell);
      const sm = submodels.find((s) => url === `${AXON}/submodels/${base64Url(s.id)}`);
      if (sm) return json(200, sm);
      return json(503, { Code: 100, Arguments: { connector_demo: 'NotFound: Product not found.' } });
    };
  };

  /** App mit veröffentlichter Konfiguration gegen die Attrappe. */
  async function dppApp(fetchImpl: FetchImpl, source: 'backoffice' | 'submodel' | 'auto' = 'backoffice', metadataSemanticId?: string, more: Partial<ViewerConfig['dpp']> = {}) {
    const a = await buildApp({ env: env(dir), fetchImpl });
    const login = await a.inject({ method: 'POST', url: '/api/auth/login', payload: { username: 'admin', password: 'password' } });
    const auth = { authorization: `Bearer ${login.json<{ token: string }>().token}` };
    const cfg = defaultConfig();
    cfg.server = { baseUrl: AXON, idDomain: DOMAIN, testItemId: '181363' };
    cfg.dpp = { ...cfg.dpp, source, ...(metadataSemanticId && { metadataSemanticId }), lastUpdate: '2026-12-01', economicOperatorId: 'gxx:ppp456789', contentSpecificationIds: [NAMEPLATE, '0173-1#01-AHX837#002'], ...more };
    expect((await a.inject({ method: 'PUT', url: '/api/admin/config', headers: auth, payload: cfg })).statusCode).toBe(200);
    return a;
  }

  const get = (a: FastifyInstance, url: string) => a.inject({ method: 'GET', url });
  const byId = (id: string) => `/v1/dpps/${encodeURIComponent(id)}`;
  const byProduct = (id: string) => `/v1/dppsByProductId/${encodeURIComponent(id)}`;
  const code = (res: { json: <T>() => T }) => res.json<{ messages: { code: string }[] }>().messages[0]!.code;

  let local: FastifyInstance | undefined;
  beforeEach(() => {
    calls = [];
    local = undefined;
  });
  afterEach(async () => {
    await local?.close();
  });

  it('dokumentiert unter /swagger/json genau die drei Pflichtaufrufe', async () => {
    const res = await app.inject({ method: 'GET', url: '/swagger/json' });
    expect(res.statusCode).toBe(200);
    const doc = res.json<{ paths: Record<string, Record<string, { operationId: string }>> }>();
    const ops = Object.entries(doc.paths).flatMap(([path, methods]) =>
      Object.entries(methods).map(([m, op]) => `${m.toUpperCase()} ${path} ${op.operationId}`),
    );
    expect(ops.sort()).toEqual([
      'GET /v1/dpps/{dppId} ReadDPPById',
      'GET /v1/dppsByProductId/{productId} ReadDPPByProductId',
      'POST /v1/dppsByProductIds ReadDPPIdsByProductIds',
    ]);
  });

  it('liefert die Swagger-Seite unter /swagger mit eigenem Titel, AXON-Logo und Rückweg statt Fastify', async () => {
    const res = await app.inject({ method: 'GET', url: '/swagger/' });
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toContain('text/html');
    expect(res.body).toContain('<title>Axon Viewer · DPP API</title>');
    expect(res.body).toContain('theme/axon.js');
    const init = (await app.inject({ method: 'GET', url: '/swagger/static/swagger-initializer.js' })).body;
    const logo = Buffer.from(/data:image\/svg\+xml;base64,([^']+)/.exec(init)![1]!, 'base64').toString();
    expect(logo).not.toMatch(/fastify/i);
    expect(logo).toContain('<svg');
    const theme = await app.inject({ method: 'GET', url: '/swagger/static/theme/axon.js' });
    expect(theme.statusCode).toBe(200);
    expect(theme.body).toContain('Back to the viewer');
    expect(theme.body).toContain('banner.enabled');
    // Logo ohne Link (kein img.href = '/' mit eigenem Ziel); Kopfleiste auch im Dunkelmodus hell
    expect(init).not.toContain("img.href = '/'");
    const css = (await app.inject({ method: 'GET', url: '/swagger/static/theme/axon.css' })).body;
    expect(css).toMatch(/html\.dark-mode \.swagger-ui \.topbar \{ background: #fff/);
  });

  it('API-Doku ohne Beschreibung, ohne Normen und Kapitelnummern, Kennungen als Klartext erklärt', async () => {
    const doc = (await app.inject({ method: 'GET', url: '/swagger/json' })).json<Record<string, unknown>>();
    expect((doc.info as Record<string, unknown>).description).toBeUndefined();
    expect(JSON.stringify(doc.paths)).not.toContain('%3A');
    const texts: string[] = [];
    const walk = (v: unknown, key = ''): void => {
      if (key === 'examples' || key === 'example') return;
      if (typeof v === 'string' && ['summary', 'description', 'title'].includes(key)) texts.push(v);
      else if (Array.isArray(v)) v.forEach((x) => walk(x));
      else if (v && typeof v === 'object') Object.entries(v).forEach(([k, x]) => walk(x, k));
    };
    walk(doc);
    expect(texts.length).toBeGreaterThan(10);
    // Zahlen wie 4.2 oder 7.2 sind Abschnitte; Normnamen nirgends
    expect(texts.filter((t) => /\b\d+\.\d+\b/.test(t.replace(/\d+\.\d+\.\d+/g, '')))).toEqual([]);
    expect(texts.filter((t) => /EN 1822\d/.test(t))).toEqual([]);
  });

  it('ReadDPPById liefert den Pass aus dem Backoffice: Kopf und Inhalte unter ihrer Kennung', async () => {
    local = await dppApp(fakeAxon());
    const res = await get(local, byId(PASS_ID));
    expect(res.statusCode).toBe(200);
    const doc = res.json<Record<string, unknown>>();
    expect(doc).toMatchObject({
      digitalProductPassportId: PASS_ID,
      uniqueProductIdentifier: PRODUCT_ID,
      granularity: 'Model',
      dppSchemaVersion: 'ENXXX:v1.0',
      dppStatus: 'Active',
      lastUpdated: '2026-12-01T00:00:00Z',
      economicOperatorId: 'gxx:ppp456789',
      contentSpecificationIds: [NAMEPLATE, '0173-1#01-AHX837#002'],
    });
    expect('facilityId' in doc).toBe(false);
    const nameplate = doc[NAMEPLATE] as Record<string, unknown>;
    expect(nameplate.ManufacturerName).toEqual([{ value: 'Pepperl+Fuchs SE', language: 'en' }]);
    expect(nameplate.CompanyLogo).toMatchObject({
      url: expect.stringMatching(/^https:\/\/axon\.example\.org\/submodels\/.+\/submodel-elements\/CompanyLogo\/attachment$/),
    });
    expect(doc['0173-1#01-AHX837#002']).toBeTypeOf('object');
    // Nur Inhalte laden: Dokumentation und Änderungsmitteilungen gehören nicht dazu
    expect(calls.some((u) => u.endsWith(base64Url(`${DOMAIN}/sm/HandoverDocumentation?itemId=181363`)))).toBe(false);
    expect(calls.some((u) => u.endsWith(base64Url(`${DOMAIN}/sm/ProductChangeNotifications?itemId=181363`)))).toBe(false);
  });

  it('ReadDPPByProductId liefert denselben Pass über die Produktkennung', async () => {
    local = await dppApp(fakeAxon());
    const res = await get(local, byProduct(PRODUCT_ID));
    expect(res.statusCode).toBe(200);
    expect(res.json<{ digitalProductPassportId: string }>().digitalProductPassportId).toBe(PASS_ID);
  });

  it('gibt 404, wenn die Kennung nicht genau zum Pass gehört', async () => {
    local = await dppApp(fakeAxon());
    for (const url of [
      byProduct('https://fremd.example.org/181363'),
      byId('https://fremd.example.org/dpp?itemId=181363'),
      byId(`${DOMAIN}/dpp`),
      byProduct(`${DOMAIN}/999999`),
    ]) {
      const res = await get(local, url);
      expect(res.statusCode, url).toBe(404);
      expect(code(res)).toBe('ClientErrorResourceNotFound');
    }
  });

  it('ReadDPPIdsByProductIds liefert die Pass-IDs der gefundenen Produkte, unbekannte fehlen', async () => {
    local = await dppApp(fakeAxon());
    const res = await local.inject({ method: 'POST', url: '/v1/dppsByProductIds', payload: [PRODUCT_ID, `${DOMAIN}/999999`, PRODUCT_ID] });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual([PASS_ID]);
    // ohne Inhalte: nur Schalen, keine Teilmodelle
    expect(calls.length).toBeGreaterThan(0);
    expect(calls.every((u) => u.includes('/shells/'))).toBe(true);
  });

  it('weist leere, falsche und zu große Mengen mit 400 ab', async () => {
    for (const payload of [[], { productId: 'x' }, Array.from({ length: 101 }, (_, i) => `${DOMAIN}/${i}`)]) {
      const bad = await app.inject({ method: 'POST', url: '/v1/dppsByProductIds', payload });
      expect(bad.statusCode).toBe(400);
      expect(code(bad)).toBe('ClientErrorBadRequest');
    }
    const empty = await app.inject({ method: 'POST', url: '/v1/dppsByProductIds', headers: { 'content-type': 'application/json' } });
    expect(empty.statusCode).toBe(400);
  });

  it('liest die Angaben bei Quelle Teilmodell aus DppMetadata', async () => {
    local = await dppApp(fakeAxon({ withDpp: true }), 'submodel');
    const res = await get(local, byId('https://example.org/dpp/4711?itemId=181363'));
    expect(res.statusCode).toBe(200);
    const doc = res.json<Record<string, unknown>>();
    expect(doc).toMatchObject({ digitalProductPassportId: 'https://example.org/dpp/4711?itemId=181363', granularity: 'Batch', lastUpdated: '2025-08-22T03:12:00Z' });
    expect(Object.keys(doc)).toContain('0173-1#01-AHF578#003');
    expect(Object.keys(doc)).not.toContain(NAMEPLATE);
  });

  it('gibt bei Quelle Teilmodell ohne DppMetadata 404', async () => {
    local = await dppApp(fakeAxon(), 'submodel');
    const res = await get(local, byProduct(PRODUCT_ID));
    expect(res.statusCode).toBe(404);
  });

  it('nimmt bei Quelle „auto“ DppMetadata, wenn vorhanden, sonst die Angaben aus dem Backoffice', async () => {
    local = await dppApp(fakeAxon({ withDpp: true }), 'auto');
    const fromSm = await get(local, byProduct(PRODUCT_ID));
    expect(fromSm.statusCode).toBe(200);
    expect(fromSm.json()).toMatchObject({ digitalProductPassportId: 'https://example.org/dpp/4711?itemId=181363', granularity: 'Batch' });
    await local.close();

    // ohne Verweis auf DppMetadata und mit Verweis, aber ohne Teilmodell in Axon
    for (const axon of [fakeAxon(), fakeAxon({ withDpp: true, dppMissing: true })]) {
      local = await dppApp(axon, 'auto');
      const res = await get(local, byProduct(PRODUCT_ID));
      expect(res.statusCode).toBe(200);
      expect(res.json()).toMatchObject({ digitalProductPassportId: PASS_ID, granularity: 'Model', lastUpdated: '2026-12-01T00:00:00Z' });
      await local.close();
    }
    local = undefined;
  });

  it('erkennt DppMetadata an der eingestellten semanticId', async () => {
    const own = 'urn:example:dpp-metadata:2';
    local = await dppApp(fakeAxon({ withDpp: true, dppSemanticId: own }), 'submodel', own);
    const res = await get(local, byProduct(PRODUCT_ID));
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ granularity: 'Batch' });
    await local.close();
    // mit der Vorgabe passt die semanticId nicht: kein Pass
    local = await dppApp(fakeAxon({ withDpp: true, dppSemanticId: own }), 'submodel');
    expect((await get(local, byProduct(PRODUCT_ID))).statusCode).toBe(404);
  });

  it('weist eine leere semanticId beim Speichern ab', async () => {
    const login = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { username: 'admin', password: 'password' } });
    const cfg = defaultConfig();
    cfg.dpp.metadataSemanticId = '  ';
    const headers = { authorization: `Bearer ${login.json<{ token: string }>().token}` };
    expect((await app.inject({ method: 'PUT', url: '/api/admin/config', headers, payload: cfg })).statusCode).toBe(400);
  });

  it('gibt 502, wenn Axon Core ausfällt', async () => {
    local = await dppApp(fakeAxon({ status: 500 }));
    const res = await get(local, byId(PASS_ID));
    expect(res.statusCode).toBe(502);
    expect(code(res)).toBe('ServerErrorBadGateway');
    const bulk = await local.inject({ method: 'POST', url: '/v1/dppsByProductIds', payload: [PRODUCT_ID] });
    expect(bulk.statusCode).toBe(502);
  });

  it('liefert mit representation=full denselben Kopf und die Inhalte unter elements, 400 für unbekannte Darstellung', async () => {
    local = await dppApp(fakeAxon());
    const compact = (await get(local, `${byId(PASS_ID)}?representation=compressed`)).json<Record<string, unknown>>();
    const res = await get(local, `${byId(PASS_ID)}?representation=full`);
    expect(res.statusCode).toBe(200);
    const full = res.json<Record<string, unknown>>();
    const header = Object.keys(compact).filter((k) => !(compact.contentSpecificationIds as string[]).includes(k));
    expect(Object.keys(full)).toEqual([...header, 'elements']);
    const sections = full.elements as { elementId: string; objectType: string; elements: unknown[] }[];
    expect(sections.map((s) => s.elementId)).toEqual((compact.contentSpecificationIds as string[]).filter((id) => id in compact));
    expect(sections.every((s) => s.objectType === 'DataElementCollection' && s.elements.length > 0)).toBe(true);
    expect((await get(local, `${byProduct(PRODUCT_ID)}?representation=full`)).json<Record<string, unknown>>().elements).toEqual(sections);
    expect((await get(local, `${byId(PASS_ID)}?representation=bunt`)).statusCode).toBe(400);
  });

  it('gibt 500, solange keine Konfiguration veröffentlicht ist', async () => {
    const res = await get(app, byId(PASS_ID));
    expect(res.statusCode).toBe(500);
    expect(code(res)).toBe('ServerInternalError');
  });

  it('ReadDPPIdsByProductIds in Portionen: limit begrenzt die Aufrufe, X-Next-Cursor nennt die Fortsetzung', async () => {
    local = await dppApp(fakeAxon());
    const payload = [`${DOMAIN}/999999`, PRODUCT_ID, `${DOMAIN}/888888`];
    const post = (query: string) => local!.inject({ method: 'POST', url: `/v1/dppsByProductIds${query}`, payload });

    calls = [];
    const first = await post('?limit=2');
    expect(first.statusCode).toBe(200);
    expect(first.json()).toEqual([PASS_ID]);
    expect(first.headers['x-next-cursor']).toBe('2');
    expect(calls).toHaveLength(2);

    calls = [];
    const last = await post('?limit=2&cursor=2');
    expect(last.statusCode).toBe(200);
    expect(last.json()).toEqual([]);
    expect(last.headers['x-next-cursor']).toBeUndefined();
    expect(calls).toHaveLength(1);

    // ohne limit: alles in einem Zug, kein Cursor; cursor allein liefert den Rest
    expect((await post('')).headers['x-next-cursor']).toBeUndefined();
    expect((await post('?cursor=1')).json()).toEqual([PASS_ID]);

    // eine nach dem Bereinigen leere Liste bleibt ohne Cursor eine leere Antwort, kein Fehler
    const blank = await local.inject({ method: 'POST', url: '/v1/dppsByProductIds', payload: ['  '] });
    expect(blank.statusCode).toBe(200);
    expect(blank.json()).toEqual([]);

    for (const query of ['?cursor=3', '?cursor=abc', '?cursor=-1', '?cursor=', '?limit=0', '?limit=101', '?limit=x']) {
      const bad = await post(query);
      expect(bad.statusCode, query).toBe(400);
      expect(code(bad)).toBe('ClientErrorBadRequest');
    }
  });

  it('Sprachkennungen im Pass folgen der Zuordnung aus dem Backoffice', async () => {
    local = await dppApp(fakeAxon(), 'backoffice', undefined, { languageTags: [{ from: 'EN', to: 'en-GB' }] });
    const doc = (await get(local, byId(PASS_ID))).json<Record<string, Record<string, unknown>>>();
    expect(doc[NAMEPLATE]!.ManufacturerName).toEqual([{ value: 'Pepperl+Fuchs SE', language: 'en-GB' }]);
  });

  it('Adresse eines Produkts liefert je nach Accept die Seite oder den Pass als JSON', async () => {
    const dist = join(dir, 'kein-frontend');
    mkdirSync(dist, { recursive: true });
    writeFileSync(join(dist, 'index.html'), '<!doctype html><title>spa</title>');
    local = await dppApp(fakeAxon());
    const ask = (url: string, accept?: string) => local!.inject({ method: 'GET', url, headers: accept ? { accept } : {} });
    const BROWSER = 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8';

    for (const url of ['/181363']) {
      const json = await ask(url, 'application/json');
      expect(json.statusCode, url).toBe(200);
      expect(json.headers['content-type'], url).toContain('application/json');
      expect(json.headers.vary, url).toBe('Accept');
      expect(json.json<{ digitalProductPassportId: string }>().digitalProductPassportId, url).toBe(PASS_ID);

      for (const accept of [BROWSER, '*/*', undefined, 'text/html, application/json;q=0.9', 'application/json, text/html']) {
        const page = await ask(url, accept);
        expect(page.headers['content-type'], `${url} ${accept}`).toContain('text/html');
        expect(page.body).toContain('spa');
        expect(page.headers.vary).toBe('Accept');
      }
    }

    // JSON vor HTML gewichtet, Darstellung wie unter /v1
    const full = await ask('/181363?representation=full', 'text/html;q=0.5, application/json');
    expect(full.json<{ elements: unknown[] }>().elements.length).toBeGreaterThan(0);
    expect((await ask('/181363?representation=bunt', 'application/json')).statusCode).toBe(400);

    const missing = await ask('/999999', 'application/json');
    expect(missing.statusCode).toBe(404);
    expect(code(missing)).toBe('ClientErrorResourceNotFound');

    // Seiten der App ohne Produktadresse bleiben die App, auch wenn JSON verlangt ist
    // auch die Adressen von Asset-ID und Pass-ID: sie gehören zur API unter /v1
    for (const url of ['/', '/backoffice', '/181363/business', '/aas?itemId=181363', '/dpp', '/api', '/v1', '/at', '/at/181363', '/dpp?itemId=181363', '/at/dpp?itemId=181363']) {
      const page = await ask(url, 'application/json');
      expect(page.body, url).toContain('spa');
    }
    expect((await ask('/v1/unbekannt', 'application/json')).statusCode).toBe(404);
  });

  it('Adresse eines Produkts liefert den Pass als JSON auch ohne gebautes Frontend', async () => {
    local = await dppApp(fakeAxon());
    const json = await local.inject({ method: 'GET', url: '/181363', headers: { accept: 'application/json' } });
    expect(json.json<{ digitalProductPassportId: string }>().digitalProductPassportId).toBe(PASS_ID);
    expect((await local.inject({ method: 'GET', url: '/181363' })).statusCode).toBe(404);
  });

  it('gibt unbekannte /v1-Pfade nicht an die Single-Page-App', async () => {
    const dist = join(dir, 'kein-frontend');
    mkdirSync(dist, { recursive: true });
    writeFileSync(join(dist, 'index.html'), '<!doctype html><title>spa</title>');
    const withSpa = await buildApp({ env: env(dir) });
    try {
      expect((await withSpa.inject({ method: 'GET', url: '/v1/unbekannt' })).statusCode).toBe(404);
      expect((await withSpa.inject({ method: 'GET', url: '/4711' })).body).toContain('spa');
    } finally {
      await withSpa.close();
    }
  });
});
