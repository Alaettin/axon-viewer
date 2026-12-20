import { describe, expect, it } from 'vitest';
import {
  assemblePassport,
  base64Url,
  compressedSubmodel,
  dppFromSubmodel,
  expandedSubmodel,
  itemIdFromDppId,
  itemIdFromProductId,
  passportDataType,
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
    expect(out.Temp).toEqual({ min: -20, max: 60 });
    expect('Reset' in out).toBe(false);
  });
});

const ref = (...values: string[]) => ({ type: 'ModelReference', keys: values.map((value) => ({ type: 'Submodel', value })) });

/** AAS-Eigenheiten, die EN 18223 nicht kennt */
const special: Submodel = {
  id: 'urn:sm:special',
  semanticId: sem('urn:special'),
  submodelElements: [
    {
      modelType: 'Entity',
      idShort: 'Part',
      entityType: 'SelfManagedEntity',
      globalAssetId: 'urn:asset:part',
      statements: [{ modelType: 'Property', idShort: 'Serial', valueType: 'xs:string', value: 'S-1' }],
    },
    { modelType: 'ReferenceElement', idShort: 'Link', value: ref('urn:sm:other', 'Target') },
    { modelType: 'Blob', idShort: 'Raw', contentType: 'text/plain', value: 'SGFsbG8=' },
    { modelType: 'Property', idShort: 'Empty', valueType: 'xs:string' },
    { modelType: 'File', idShort: 'NoFile', contentType: 'application/pdf' },
    { modelType: 'RelationshipElement', idShort: 'Rel', first: ref('a'), second: ref('b') },
  ],
};

describe('kompakte Form ohne AAS-Eigenheiten', () => {
  const out = compressedSubmodel(special, 'https://aas.example.org');

  it('gibt Entity nur mit ihren Aussagen, Referenz als Ziel, Blob als base64', () => {
    expect(out.Part).toEqual({ Serial: 'S-1' });
    expect(out.Link).toBe('Target');
    expect(out.Raw).toBe('SGFsbG8=');
  });

  it('lässt Elemente ohne Wert und Beziehungen weg', () => {
    expect(Object.keys(out)).toEqual(['Part', 'Link', 'Raw']);
  });
});

describe('volle Form nach Anhang A', () => {
  const sm: Submodel = {
    id: 'https://viewer.example.org/sm/Nameplate?itemId=4711',
    semanticId: sem('urn:nameplate'),
    submodelElements: [
      { modelType: 'Property', idShort: 'Count', semanticId: sem('0173-1#02-AAA001#001'), valueType: 'xs:int', value: '42' },
      { modelType: 'MultiLanguageProperty', idShort: 'Name', value: [{ language: 'en', text: 'Sensor' }] },
      { modelType: 'File', idShort: 'Manual', contentType: 'application/pdf', value: 'https://files.example.org/a.pdf' },
      {
        modelType: 'SubmodelElementList',
        idShort: 'Tags',
        valueTypeListElement: 'xs:string',
        value: [
          { modelType: 'Property', valueType: 'xs:string', value: 'a' },
          { modelType: 'Property', valueType: 'xs:string', value: 'b' },
        ],
      },
      { modelType: 'SubmodelElementCollection', idShort: 'Address', value: [{ modelType: 'Property', idShort: 'City', valueType: 'xs:string', value: 'Musterstadt' }] },
      { modelType: 'Range', idShort: 'Temp', valueType: 'xs:int', min: '-20', max: '60' },
      { modelType: 'Operation', idShort: 'Reset' },
    ],
  };
  const out = expandedSubmodel(sm, 'urn:nameplate', 'https://aas.example.org');
  const el = (id: string) => (out.elements as Record<string, unknown>[]).find((e) => e.elementId === id);

  it('macht das Teilmodell zur Sammlung unter der contentSpecificationId', () => {
    expect(out).toMatchObject({ elementId: 'urn:nameplate', objectType: 'DataElementCollection', dictionaryReference: 'urn:nameplate' });
    expect((out.elements as unknown[]).map((e) => (e as { elementId: string }).elementId)).toEqual(['Count', 'Name', 'Manual', 'Tags', 'Address', 'Temp']);
  });

  it('gibt jedem Element Typ, Wörterbuchbezug und Datentyp in fester Reihenfolge', () => {
    expect(el('Count')).toEqual({ elementId: 'Count', objectType: 'SingleValuedDataElement', dictionaryReference: '0173-1#02-AAA001#001', valueDataType: 'xs:int', value: 42 });
    expect(Object.keys(el('Count')!)).toEqual(['elementId', 'objectType', 'dictionaryReference', 'valueDataType', 'value']);
    expect(el('Name')).toEqual({ elementId: 'Name', objectType: 'MultiLanguageDataElement', valueDataType: 'xs:string', value: [{ value: 'Sensor', language: 'en' }] });
    expect(el('Manual')).toEqual({ elementId: 'Manual', objectType: 'RelatedResource', contentType: 'application/pdf', url: 'https://files.example.org/a.pdf', resourceTitle: 'Manual' });
  });

  it('listet Kinder immer unter elements, Listeneinträge mit ihrem Index', () => {
    expect(el('Tags')).toEqual({
      elementId: 'Tags',
      objectType: 'MultiValuedDataElement',
      valueDataType: 'xs:string',
      elements: [
        { elementId: '0', objectType: 'SingleValuedDataElement', valueDataType: 'xs:string', value: 'a' },
        { elementId: '1', objectType: 'SingleValuedDataElement', valueDataType: 'xs:string', value: 'b' },
      ],
    });
    expect(el('Address')).toMatchObject({ objectType: 'DataElementCollection', elements: [{ elementId: 'City', value: 'Musterstadt' }] });
    expect(el('Temp')).toMatchObject({ objectType: 'DataElementCollection', elements: [{ elementId: 'min', value: -20 }, { elementId: 'max', value: 60 }] });
  });

  it('behandelt AAS-Eigenheiten wie die kompakte Form', () => {
    const full = expandedSubmodel(special, 'urn:special', 'https://aas.example.org');
    expect(full.elements).toEqual([
      {
        elementId: 'Part',
        objectType: 'DataElementCollection',
        elements: [{ elementId: 'Serial', objectType: 'SingleValuedDataElement', valueDataType: 'xs:string', value: 'S-1' }],
      },
      { elementId: 'Link', objectType: 'SingleValuedDataElement', valueDataType: 'xs:string', value: 'Target' },
      { elementId: 'Raw', objectType: 'SingleValuedDataElement', valueDataType: 'xs:base64Binary', value: 'SGFsbG8=' },
    ]);
  });
});

/** Leere Strukturen: die Norm verlangt in Gruppen, Listen und Sprachlisten mindestens einen Eintrag */
const hollow: Submodel = {
  id: 'urn:sm:hollow',
  semanticId: sem('urn:hollow'),
  submodelElements: [
    { modelType: 'SubmodelElementCollection', idShort: 'EmptyGroup', value: [] },
    { modelType: 'SubmodelElementCollection', idShort: 'OnlyEmptyInside', value: [{ modelType: 'SubmodelElementCollection', idShort: 'Inner', value: [{ modelType: 'Property', idShort: 'NoValue', valueType: 'xs:string' }] }] },
    { modelType: 'SubmodelElementList', idShort: 'EmptyList', value: [] },
    { modelType: 'Range', idShort: 'NoBounds', valueType: 'xs:int' },
    { modelType: 'MultiLanguageProperty', idShort: 'NoTexts', value: [] },
    { modelType: 'MultiLanguageProperty', idShort: 'NoLangs' },
    { modelType: 'MultiLanguageProperty', idShort: 'HalfTexts', value: [{ language: 'en', text: '' }, { language: '', text: 'ohne Sprache' }] },
    { modelType: 'Entity', idShort: 'EmptyEntity', entityType: 'CoManagedEntity', statements: [] },
  ],
};

describe('leere Strukturen entfallen', () => {
  const keep = { modelType: 'MultiLanguageProperty', idShort: 'Kept', value: [{ language: 'en', text: '' }, { language: 'de', text: 'bleibt' }] };
  const withOne: Submodel = { ...hollow, submodelElements: [...hollow.submodelElements!, keep] };

  it('kompakt: keine leeren Objekte und Listen, Einträge ohne Text oder Sprache fallen aus der Sprachliste', () => {
    expect(compressedSubmodel(withOne, 'https://aas.example.org')).toEqual({ Kept: [{ value: 'bleibt', language: 'de' }] });
  });

  it('voll: kein Element mit leerem elements oder value', () => {
    expect(expandedSubmodel(withOne, 'urn:hollow', 'https://aas.example.org').elements).toEqual([
      { elementId: 'Kept', objectType: 'MultiLanguageDataElement', valueDataType: 'xs:string', value: [{ value: 'bleibt', language: 'de' }] },
    ]);
  });

  it('ein Abschnitt ohne Inhalt entfällt in beiden Formen, ohne Abschnitt gibt es kein elements', () => {
    const m = meta({ contentIds: ['urn:hollow'] });
    const compact = assemblePassport(m, [hollow], 'https://aas.example.org');
    expect(Object.keys(compact)).toEqual(Object.keys(passportHeader(m)));
    const full = assemblePassport(m, [hollow], 'https://aas.example.org', 'full');
    expect(Object.keys(full)).toEqual(Object.keys(passportHeader(m)));
  });
});

describe('Datentypen und Sprachkennungen', () => {
  const sm: Submodel = {
    id: 'urn:sm:types',
    semanticId: sem('urn:types'),
    submodelElements: [
      { modelType: 'Property', idShort: 'Token', valueType: 'xs:token', value: 'abc' },
      { modelType: 'Property', idShort: 'Uri', valueType: 'xs:anyURI', value: 'urn:x' },
      { modelType: 'SubmodelElementList', idShort: 'Names', valueTypeListElement: 'xs:NMTOKENS', value: [{ modelType: 'Property', valueType: 'xs:QName', value: 'a:b' }] },
      { modelType: 'MultiLanguageProperty', idShort: 'Title', value: [{ language: 'de', text: 'Sensor' }, { language: 'EN', text: 'Sensor' }, { language: 'fr', text: 'Capteur' }] },
    ],
  };

  it('lässt ausgeschlossene XSD-Typen als valueDataType weg, der Wert bleibt', () => {
    expect(passportDataType('xs:string')).toBe('xs:string');
    expect(['xs:ENTITIES', 'xs:IDREFS', 'xs:NMTOKENS', 'xs:normalizedString', 'xs:token', 'xs:language', 'xs:Name', 'xs:NCName', 'xs:ID', 'xs:IDREF', 'xs:ENTITY', 'xs:NMTOKEN', 'xs:NOTATION', 'xs:QName'].map(passportDataType)).toEqual(Array(14).fill(undefined));
    const out = expandedSubmodel(sm, 'urn:types', 'https://aas.example.org').elements as Record<string, unknown>[];
    expect(out[0]).toEqual({ elementId: 'Token', objectType: 'SingleValuedDataElement', value: 'abc' });
    expect(out[1]).toMatchObject({ valueDataType: 'xs:anyURI' });
    expect(out[2]).toEqual({ elementId: 'Names', objectType: 'MultiValuedDataElement', elements: [{ elementId: '0', objectType: 'SingleValuedDataElement', value: 'a:b' }] });
  });

  it('ordnet Sprachkennungen nach dem Backoffice zu, ohne Groß/klein; andere bleiben wie in der AAS', () => {
    const tags = [{ from: 'de', to: 'de-DE' }, { from: 'en', to: 'en-GB' }];
    const expected = [{ value: 'Sensor', language: 'de-DE' }, { value: 'Sensor', language: 'en-GB' }, { value: 'Capteur', language: 'fr' }];
    expect(compressedSubmodel(sm, 'https://aas.example.org', tags).Title).toEqual(expected);
    expect((expandedSubmodel(sm, 'urn:types', 'https://aas.example.org', tags).elements as Record<string, unknown>[])[3]!.value).toEqual(expected);
    expect(assemblePassport(meta({ contentIds: ['urn:types'] }), [sm], 'https://aas.example.org', 'compressed', tags)['urn:types']).toMatchObject({ Title: expected });
    expect((compressedSubmodel(sm, 'https://aas.example.org').Title as { language: string }[]).map((l) => l.language)).toEqual(['de', 'EN', 'fr']);
  });
});

describe('Metadaten aus dem Teilmodell DppMetadata', () => {
  const metaSm = (lastUpdate: string): Submodel => ({
    id: 'urn:sm:meta',
    submodelElements: [{ modelType: 'Property', idShort: 'lastUpdate', valueType: 'xs:string', value: lastUpdate }],
  });

  it('macht ein reines Datum zum UTC-Zeitstempel und lässt Zeitstempel stehen', () => {
    expect(dppFromSubmodel(metaSm('2026-12-01')).lastUpdate).toBe('2026-12-01T00:00:00Z');
    expect(dppFromSubmodel(metaSm('2026-12-01T08:15:00Z')).lastUpdate).toBe('2026-12-01T08:15:00Z');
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

  it('setzt die volle Form aus demselben Kopf und den Abschnitten unter elements zusammen', () => {
    const doc = assemblePassport(meta(), [nameplate('2', 'neu'), nameplate('1', 'alt')], 'https://aas.example.org', 'full');
    expect(Object.keys(doc)).toEqual([...Object.keys(passportHeader(meta())), 'elements']);
    expect(doc.elements).toEqual([
      {
        elementId: 'urn:nameplate',
        objectType: 'DataElementCollection',
        dictionaryReference: 'urn:nameplate',
        elements: [{ elementId: 'Name', objectType: 'SingleValuedDataElement', valueDataType: 'xs:string', value: 'neu' }],
      },
    ]);
  });
});
