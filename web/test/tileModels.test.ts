import { describe, expect, it } from 'vitest';
import { defaultHeader, defaultTiles } from '@axon-viewer/shared';
import { buildStandardModel } from '../src/domain/standardModel';
import { buildDataTree, countNodes } from '../src/domain/dataTree';
import { countElements } from '../src/domain/expertModel';
import { resolveSlot } from '../src/domain/headerModel';
import type { AssetAdministrationShell, Submodel } from '../src/domain/aasTypes';
import rc from './fixtures/rc-VNDP77EV202504291.json';
import pf from './fixtures/pf-181363.json';
import np4 from './fixtures/idta-nameplate-4-example.json';
import handover2 from './fixtures/idta-handover-2-example.json';

type Env = { assetAdministrationShells: AssetAdministrationShell[]; submodels: Submodel[] };
type Fixture = { shell: AssetAdministrationShell; submodels: Submodel[] };
const BASE = 'https://aas.example.com';
const RC = rc as unknown as Fixture;
const ctx = { baseUrl: BASE, locale: 'en', itemId: 'X', today: '2026-12-15' };
const fromEnv = (e: Env) => ({ shell: e.assetAdministrationShells[0]!, submodels: e.submodels });

describe('Typenschild 4.0 (IDTA-Beispiel)', () => {
  const { shell, submodels } = fromEnv(np4 as unknown as Env);
  const m = buildStandardModel(shell, submodels, ctx);

  it('erkennt die neue semanticId und liest die neuen idShorts', () => {
    const f = Object.fromEntries(m.nameplate!.fields.map((x) => [x.key, x.value]));
    expect(f).toMatchObject({
      manufacturer: 'Muster AG',
      family: 'FLM',
      model: 'FLM90X',
      articleNumber: '90X12345',
      orderCode: 'FLM90X12345',
      serial: '12345678',
      hardware: '1.0.0',
      origin: 'Germany',
    });
  });

  it('füllt den Kopf wie bei 3.0', () => {
    expect(m.hero).toMatchObject({ manufacturer: 'Muster AG', family: 'FLM', designation: 'FLM90X', serial: '12345678' });
  });

  it('liest Anschrift, Logo und Kennzeichnung samt Bild', () => {
    expect(m.nameplate!.address).toBe('Musterstraße 12, 10719 Musterstadt, Germany');
    expect(m.nameplate!.logo).toMatch(/\/submodel-elements\/CompanyLogo\/attachment$/);
    expect(m.nameplate!.markings[0]).toMatchObject({ name: 'CE', certificate: 'KAMA99CE1105/128' });
    expect(m.nameplate!.markings[0]!.image).toMatch(/Markings%5B0%5D\.MarkingFile\/attachment$/);
  });
});

describe('Dokumentation 2.0 (IDTA-Beispiel)', () => {
  const { shell, submodels } = fromEnv(handover2 as unknown as Env);
  const m = buildStandardModel(shell, submodels, ctx);

  it('liest Klasse nach VDI 2770, Version, Datum, Sprachen und Vorschau', () => {
    expect(m.documents!.items[0]).toMatchObject({
      title: 'Datasheet 123-ABC-456 (en)',
      classId: '02-01',
      className: 'Technical specification',
      version: '1.0',
      languages: 'EN',
      kind: 'PDF',
    });
    expect(m.documents!.items[0]!.preview).toMatch(/DocumentVersions%5B0%5D\.PreviewFile\/attachment$/);
  });
});

describe('Erkennung über die Einstellungen im Backoffice', () => {
  it('ohne die semanticId fällt das Typenschild in den allgemeinen Baum', () => {
    const tiles = { ...defaultTiles(), nameplate: defaultTiles().nameplate.filter((id) => !id.includes('/3/0/')) };
    const m = buildStandardModel(RC.shell, RC.submodels, { ...ctx, tiles });
    expect(m.nameplate).toBeUndefined();
    expect(m.others.map((o) => o.idShort)).toContain('Nameplate');
    // Kopfwerte kommen trotzdem aus dem Typenschild
    expect(m.hero.manufacturer).toBe('VoltaNova GmbH');
  });

  it('eine eigene semanticId löst die Kachel aus', () => {
    const own = 'https://neoception.com/test/us11381/sm/Units/semantic';
    const m = buildStandardModel(RC.shell, RC.submodels, { ...ctx, tiles: { ...defaultTiles(), technical: [own] } });
    expect(m.technical?.submodelId).toBe(RC.submodels.find((s) => s.idShort === 'US11381_Units')!.id);
    expect(m.others.map((o) => o.idShort)).not.toContain('US11381_Units');
  });
});

describe('Alle Daten anzeigen', () => {
  it('jedes Element jedes Teilmodells steht im Baum', () => {
    for (const sm of [...RC.submodels, ...(handover2 as unknown as Env).submodels, ...(np4 as unknown as Env).submodels]) {
      expect(countNodes(buildDataTree(sm, ctx))).toBe(countElements([sm]));
    }
  });

  it('kein Teilmodell geht verloren: Kachel oder eigener Baum', () => {
    const m = buildStandardModel(RC.shell, RC.submodels, ctx);
    const shown = new Set([m.nameplate?.submodelId, m.documents?.submodelId, ...m.others.map((o) => o.submodelId)]);
    // rc: PCN ohne datierte Einträge, also kein Lebenszyklus, sondern ein eigener Baum
    expect(m.lifecycle).toBeUndefined();
    for (const sm of RC.submodels) expect(shown.has(sm.id)).toBe(true);
  });

  it('mit Lebenszyklus steckt die PCN in dessen Baum', () => {
    const { shell, submodels } = pf as unknown as Fixture;
    const m = buildStandardModel(shell, submodels, ctx);
    const pcn = submodels.find((s) => s.idShort === 'ProductChangeNotifications')!;
    expect(m.lifecycle!.events.length).toBeGreaterThan(0);
    expect(m.lifecycle!.tree!.length).toBe(pcn.submodelElements!.length);
    expect(m.others.map((o) => o.submodelId)).not.toContain(pcn.id);
  });
});

describe('Kopfwerte aus dem Backoffice', () => {
  const auto = () => 'AUTO';
  const np = 'https://admin-shell.io/idta/nameplate/3/0/Nameplate';

  it('fester Text in der gewählten Sprache, sonst Englisch', () => {
    expect(resolveSlot({ mode: 'fixed', text: { en: 'Pump', de: 'Pumpe' } }, RC.submodels, 'de', auto)).toBe('Pumpe');
    expect(resolveSlot({ mode: 'fixed', text: { en: 'Pump', de: '' } }, RC.submodels, 'de', auto)).toBe('Pump');
  });

  it('aus der AAS über semanticId, idShort oder idShortPath', () => {
    expect(resolveSlot({ mode: 'aas', submodel: np, property: '0112/2///61987#ABA951#009' }, RC.submodels, 'en', auto)).toBe('VNDP77EV202504291');
    expect(resolveSlot({ mode: 'aas', submodel: np, property: 'SerialNumber' }, RC.submodels, 'en', auto)).toBe('VNDP77EV202504291');
    expect(resolveSlot({ mode: 'aas', submodel: np, property: 'Markings[1].MarkingName' }, RC.submodels, 'en', auto)).toBe('CE marking');
  });

  it('ohne Treffer greift die eingebaute Regel, „none“ blendet aus', () => {
    expect(resolveSlot({ mode: 'aas', submodel: np, property: 'GibtEsNicht' }, RC.submodels, 'en', auto)).toBe('AUTO');
    expect(resolveSlot({ mode: 'aas', submodel: 'urn:anderes', property: 'SerialNumber' }, RC.submodels, 'en', auto)).toBe('AUTO');
    expect(resolveSlot({ mode: 'none' }, RC.submodels, 'en', auto)).toBeUndefined();
  });

  it('Kennzahlen: eigene aus der AAS, eingebaute nur mit Wert', () => {
    const header = { ...defaultHeader(), kpis: [
      { label: { en: '', de: '' }, source: { type: 'co2' as const } },
      { label: { en: 'Serial', de: '' }, source: { type: 'aas' as const, submodel: np, property: 'SerialNumber' } },
      { label: { en: '', de: '' }, source: { type: 'documents' as const } },
    ] };
    const m = buildStandardModel(RC.shell, RC.submodels, { ...ctx, header });
    expect(m.kpis).toEqual([
      { key: 'aas-1', value: 'VNDP77EV202504291', label: 'Serial' },
      { key: 'documents', value: '2', label: undefined, builtin: 'documents' },
    ]);
  });
});
