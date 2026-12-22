import type { BrowserContext, Route } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Ersatz für rc.test.dti.neoception.dev aus dem Fixture vom 15.12.2026, für Läufe mit E2E_MOCK=1
 * (rc antwortete am 17.12.2026 dauerhaft mit Code 208 „Invalid object name 'Rules'“).
 * Jede Antwort kommt mit kurzer Verzögerung, damit Ladezustände sichtbar werden.
 */
interface El {
  idShort?: string;
  value?: unknown;
  statements?: El[];
  modelType?: string;
}
interface Fixture {
  shell: { id: string; submodels: unknown[] };
  submodels: { id: string; submodelElements?: El[] }[];
}

const fixture = JSON.parse(readFileSync(join(import.meta.dirname, '../web/test/fixtures/rc-VNDP77EV202504291.json'), 'utf8')) as Fixture;
const fromB64 = (s: string) => Buffer.from(s, 'base64url').toString('utf8');
const DELAY_MS = 400;

function elementAt(list: El[] | undefined, path: string): El | undefined {
  let cur: El | undefined;
  let level = list ?? [];
  for (const part of path.match(/[^.[\]]+|\[\d+\]/g) ?? []) {
    cur = part.startsWith('[') ? level[Number(part.slice(1, -1))] : level.find((e) => e.idShort === part);
    if (!cur) return undefined;
    level = Array.isArray(cur.value) ? (cur.value as El[]) : (cur.statements ?? []);
  }
  return cur;
}

const json = (route: Route, status: number, body: unknown) =>
  route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
const notFound = (route: Route) => json(route, 503, { Code: 100, Arguments: { connector_demo: 'NotFound: Product not found.' } });

export async function mockRc(context: BrowserContext) {
  await context.route('https://rc.test.dti.neoception.dev/**', async (route) => {
    await new Promise((r) => setTimeout(r, DELAY_MS));
    const url = new URL(route.request().url());
    const [, kind, id, ...rest] = url.pathname.split('/');
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } });
    if (kind === 'description') return json(route, 200, { profiles: [] });
    if (kind === 'serialization') return route.fulfill({ status: 200, contentType: 'application/asset-administration-shell-package+xml', headers: { 'access-control-allow-origin': '*' }, body: 'aasx' });
    if (kind === 'shells') {
      if (fromB64(id!) !== fixture.shell.id) return notFound(route);
      if (rest[0] === 'asset-information') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } });
      return json(route, 200, fixture.shell);
    }
    if (kind === 'submodels') {
      const sm = fixture.submodels.find((s) => s.id === fromB64(id!));
      if (!sm) return notFound(route);
      if (rest[0] === 'submodel-elements') {
        const el = elementAt(sm.submodelElements, decodeURIComponent(rest[1] ?? ''));
        return el ? json(route, 200, el) : json(route, 404, { Message: 'not found' });
      }
      return json(route, 200, sm);
    }
    return json(route, 404, { Message: 'not mocked' });
  });
}

/** Teilmodell DppMetadata (IDTA 02099-1) mit eigenen Werten; Inhalte: Dokumentation und Herstellermitteilungen. */
export const DPP_SM_ID = `https://viewer-rc.test.dti.neoception.dev/at/sm/DppMetadata?itemId=VNDP77EV202504291`;
const prop = (idShort: string, value: string) => ({ modelType: 'Property', idShort, valueType: 'xs:string', value, semanticId: { type: 'ExternalReference', keys: [{ type: 'GlobalReference', value: `https://admin-shell.io/idta/cds/${idShort}/1` }] } });
const dppSubmodel = {
  modelType: 'Submodel',
  id: DPP_SM_ID,
  idShort: 'DppMetadata',
  semanticId: { type: 'ExternalReference', keys: [{ type: 'GlobalReference', value: 'https://admin-shell.io/idta/cds/dppMetadata/1' }] },
  submodelElements: [
    prop('digitalProductPassportId', 'https://example.org/dpp/4711'),
    prop('uniqueProductIdentifier', 'https://example.org/4711'),
    prop('granularity', 'Batch'),
    prop('dppSchemaVersion', 'ENXXX:v1.0'),
    prop('dppStatus', 'Active'),
    { ...prop('lastUpdate', '2025-08-22T03:12:00Z'), valueType: 'xs:dateTime' },
    prop('economicOperatorId', 'gxx:ppp456789'),
    prop('facilityId', 'gxx:xxx987654'),
    {
      modelType: 'SubmodelElementList',
      idShort: 'contentSpecificationIds',
      typeValueListElement: 'Property',
      value: [
        { modelType: 'Property', valueType: 'xs:string', value: '0173-1#01-AHF578#003' },
        { modelType: 'Property', valueType: 'xs:string', value: '0173-1#01-AHE582#003' },
      ],
    },
  ],
};

/**
 * Zusätzlich zu mockRc: die Schale verweist auf ein DppMetadata-Teilmodell. Später angelegte Routen
 * gehen in Playwright vor; alles andere fällt an mockRc durch. missing: die Schale verweist darauf,
 * das Teilmodell selbst fehlt (404 von mockRc).
 */
export async function mockDppSubmodel(context: BrowserContext, opts: { missing?: boolean } = {}) {
  await context.route('https://rc.test.dti.neoception.dev/**', async (route) => {
    const url = new URL(route.request().url());
    const [, kind, id, ...rest] = url.pathname.split('/');
    if (route.request().method() === 'GET' && kind === 'shells' && fromB64(id!) === fixture.shell.id && !rest.length) {
      await new Promise((r) => setTimeout(r, DELAY_MS));
      const ref = { type: 'ModelReference', keys: [{ type: 'Submodel', value: DPP_SM_ID }], referredSemanticId: dppSubmodel.semanticId };
      return json(route, 200, { ...fixture.shell, submodels: [...fixture.shell.submodels, ref] });
    }
    if (!opts.missing && route.request().method() === 'GET' && kind === 'submodels' && fromB64(id!) === DPP_SM_ID && !rest.length) {
      await new Promise((r) => setTimeout(r, DELAY_MS));
      return json(route, 200, dppSubmodel);
    }
    return route.fallback();
  });
}

/**
 * Zusätzlich zu mockRc: ein vollständigeres Typenschild. Die CE-Kennzeichnung hat eine Bilddatei (im Fixture
 * ein PDF), und es gibt eine Produktbezeichnung (fehlt im Fixture; ohne sie kann kein Ersatztitel aufblitzen).
 */
export const NAMEPLATE_DESIGNATION = 'Ersatztitel aus dem Typenschild';
export async function mockFullNameplate(context: BrowserContext) {
  const nameplate = structuredClone(fixture.submodels.find((s) => s.id.includes('/sm/Nameplate'))!);
  const file = elementAt(nameplate.submodelElements, 'Markings[1].MarkingFile') as (El & { contentType?: string }) | undefined;
  if (!file) throw new Error('Fixture ohne Markings[1].MarkingFile');
  file.value = '/aasx/suppl/ce.svg';
  file.contentType = 'image/svg+xml';
  nameplate.submodelElements!.push({ modelType: 'MultiLanguageProperty', idShort: 'ManufacturerProductDesignation', value: [{ language: 'de', text: NAMEPLATE_DESIGNATION }] });
  await context.route('https://rc.test.dti.neoception.dev/submodels/**', async (route) => {
    const [, , id, ...rest] = new URL(route.request().url()).pathname.split('/');
    if (route.request().method() === 'GET' && fromB64(id!) === nameplate.id && !rest.length) return json(route, 200, nameplate);
    return route.fallback();
  });
}
