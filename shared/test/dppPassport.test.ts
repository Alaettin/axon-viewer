import { describe, expect, it } from 'vitest';
import {
  assemblePassport,
  base64Url,
  compressedSubmodel,
  itemIdFromDppId,
  itemIdFromProductId,
  passportHeader,
  type DppMeta,
  type Submodel,
} from '../src';

const meta = (over: Partial<DppMeta> = {}): DppMeta => ({
  passportId: 'https://viewer.example.org/dpp?itemId=4711',
  productId: 'https://viewer.example.org/4711',
  granularity: 'Item',
  schemaVersion: 'ENXXX:v1.0',
  status: 'Active',
  lastUpdate: '2026-12-01T00:00:00Z',
  operatorId: 'gxx:ppp456789',
  facilityId: '',
  contentIds: ['urn:nameplate', 'urn:docs'],
  ...over,
});

const sem = (value: string) => ({ type: 'ExternalReference', keys: [{ type: 'GlobalReference', value }] });

describe('Kennungen auflösen wie die App', () => {
  it('liest die Item-ID aus der Pass-ID, auch unter /at und kodiert', () => {
    expect(itemIdFromDppId('https://viewer.example.org/dpp?itemId=4711')).toBe('4711');
    expect(itemIdFromDppId('https://viewer-rc.test.example/at/dpp?itemId=A%2FB%2047')).toBe('A/B 47');
    expect(itemIdFromDppId('https://viewer.example.org/dpp')).toBeNull();
    expect(itemIdFromDppId('kein-url')).toBeNull();
  });

  it('liest die Item-ID als letzten Pfadteil der Produktkennung', () => {
    expect(itemIdFromProductId('https://viewer.example.org/4711')).toBe('4711');
    expect(itemIdFromProductId('https://viewer-rc.test.example/at/VNDP77EV202504291')).toBe('VNDP77EV202504291');
    expect(itemIdFromProductId('https://viewer.example.org/A%20B')).toBe('A B');
    expect(itemIdFromProductId('https://viewer.example.org/aas?itemId=4711')).toBeNull();
    expect(itemIdFromProductId('https://viewer.example.org/')).toBeNull();
  });
});

describe('kompakte Form nach EN 18223', () => {
  const sm: Submodel = {
    id: 'https://viewer.example.org/sm/Nameplate?itemId=4711',
    submodelElements: [
      { modelType: 'Property', idShort: 'Count', valueType: 'xs:int', value: '42' },
      { modelType: 'Property', idShort: 'Huge', valueType: 'xs:long', value: '9007199254740993' },
      { modelType: 'Property', idShort: 'Ratio', valueType: 'xs:double', value: '0.5' },
      { modelType: 'Property', idShort: 'Flag', valueType: 'xs:boolean', value: 'true' },
      { modelType: 'Property', idShort: 'Date', valueType: 'xs:date', value: '2026-02-20' },
      { modelType: 'MultiLanguageProperty', idShort: 'Name', value: [{ language: 'en', text: 'Sensor' }, { language: 'de', text: 'Sensor DE' }] },
      { modelType: 'File', idShort: 'Logo', contentType: 'image/png', value: '/aasx/suppl/logo.png' },
      {
        modelType: 'SubmodelElementList',
        idShort: 'Docs',
        value: [{ modelType: 'File', contentType: 'application/pdf', value: 'https://files.example.org/a.pdf' }],
      },
      { modelType: 'SubmodelElementCollection', idShort: 'Address', value: [{ modelType: 'Property', idShort: 'City', valueType: 'xs:string', value: 'Musterstadt' }] },
      { modelType: 'Range', idShort: 'Temp', valueType: 'xs:int', min: '-20', max: '60' },
      { modelType: 'Operation', idShort: 'Reset' },
    ],
  };
  const out = compressedSubmodel(sm, 'https://aas.example.org/');

  it('gibt Zahlen und Wahrheitswerte als JSON-Typ, große Ganzzahlen und Datum als Text', () => {
    expect(out).toMatchObject({ Count: 42, Huge: '9007199254740993', Ratio: 0.5, Flag: true, Date: '2026-02-20' });
  });

  it('schreibt MultiLanguage als Liste aus value und language, nicht als Value-Only', () => {
    expect(out.Name).toEqual([
      { value: 'Sensor', language: 'en' },
      { value: 'Sensor DE', language: 'de' },
    ]);
  });

  it('macht Dateien zur verlinkten Ressource, relative über /attachment der Instanz', () => {
    expect(out.Logo).toEqual({
      contentType: 'image/png',
      resourceTitle: 'Logo',
      url: `https://aas.example.org/submodels/${base64Url(sm.id)}/submodel-elements/Logo/attachment`,
    });
    expect(out.Docs).toEqual([{ contentType: 'application/pdf', url: 'https://files.example.org/a.pdf' }]);
  });

  it('schachtelt Kollektionen als Objekt, Bereiche als min und max, Operationen entfallen', () => {
    expect(out.Address).toEqual({ City: 'Musterstadt' });
    expect(out.Temp).toEqual({ min: '-20', max: '60' });
    expect('Reset' in out).toBe(false);
  });
});

describe('Pass zusammensetzen', () => {
  const nameplate = (version: string, name: string): Submodel => ({
    id: `urn:sm:nameplate:${version}`,
    semanticId: sem('urn:nameplate'),
    administration: { version },
    submodelElements: [{ modelType: 'Property', idShort: 'Name', valueType: 'xs:string', value: name }],
  });

  it('beginnt mit dem Kopf in der Reihenfolge der Norm, facilityId nur wenn gesetzt', () => {
    expect(Object.keys(passportHeader(meta()))).toEqual([
      'digitalProductPassportId',
      'uniqueProductIdentifier',
      'granularity',
      'dppSchemaVersion',
      'dppStatus',
      'lastUpdated',
      'economicOperatorId',
      'contentSpecificationIds',
    ]);
    expect(passportHeader(meta({ facilityId: 'gxx:xxx987654' })).facilityId).toBe('gxx:xxx987654');
  });

  it('legt Inhalte unter ihre contentSpecificationId, nimmt bei Dubletten die neueste Fassung, lässt Fehlendes weg', () => {
    const other: Submodel = { id: 'urn:sm:other', semanticId: sem('urn:other'), submodelElements: [] };
    const doc = assemblePassport(meta(), [nameplate('2', 'neu'), nameplate('1', 'alt'), other], 'https://aas.example.org');
    expect(doc['urn:nameplate']).toEqual({ Name: 'neu' });
    expect('urn:docs' in doc).toBe(false);
    expect('urn:other' in doc).toBe(false);
    expect(Object.keys(doc).at(-1)).toBe('urn:nameplate');
  });
});
