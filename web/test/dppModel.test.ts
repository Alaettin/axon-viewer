import { describe, expect, it } from 'vitest';
import { defaultDpp } from '@axon-viewer/shared';
import { dppFromConfig, dppFromSubmodel, granularityOf, inContent, isDppMetadataHint, lastUpdateOf } from '../src/domain/dppModel';
import type { AssetAdministrationShell, Submodel } from '../src/domain/aasTypes';

const shell = (assetInformation: AssetAdministrationShell['assetInformation']): AssetAdministrationShell => ({ id: 'x', assetInformation });
const prop = (idShort: string, value: string, semanticId?: string) => ({
  modelType: 'Property',
  idShort,
  valueType: 'xs:string',
  value,
  ...(semanticId ? { semanticId: { type: 'ExternalReference', keys: [{ type: 'GlobalReference', value: semanticId }] } } : {}),
});

describe('DPP aus dem Backoffice', () => {
  it('Pass-ID ist die AAS-ID mit dpp statt aas im Pfad, Produktkennung die Asset-ID', () => {
    const m = dppFromConfig(defaultDpp(), shell({ assetKind: 'Instance', globalAssetId: 'https://id.example/ABC' }), 'ABC', 'https://id.example/');
    expect(m.passportId).toBe('https://id.example/dpp?itemId=ABC');
    expect(m.productId).toBe('https://id.example/ABC');
    expect(m.granularity).toBe('Item');
  });

  it('ohne globalAssetId gilt die Asset-ID nach dem Schema von Axon Core', () => {
    expect(dppFromConfig(defaultDpp(), shell({}), 'A B', 'https://id.example').productId).toBe('https://id.example/A%20B');
  });

  it('übernimmt die Eingaben, Datum als UTC-Zeitstempel, leeres Datum bleibt leer', () => {
    const cfg = { ...defaultDpp(), lastUpdate: '2026-12-17', economicOperatorId: ' op:1 ', facilityId: '' };
    const m = dppFromConfig(cfg, shell({ assetKind: 'Type' }), 'X', 'https://id.example');
    expect(m).toMatchObject({ status: 'Active', schemaVersion: 'ENXXX:v1.0', lastUpdate: '2026-12-17T00:00:00Z', operatorId: 'op:1', facilityId: '', granularity: 'Model' });
    expect(lastUpdateOf('')).toBe('');
  });
});

describe('Granularität aus der Art des Assets', () => {
  it('ordnet wie IDTA 02099-1, Tabelle 2', () => {
    expect(granularityOf('Instance')).toBe('Item');
    expect(granularityOf('Type')).toBe('Model');
    expect(granularityOf('Batch')).toBe('Batch');
    expect(granularityOf('NotApplicable')).toBe('');
    expect(granularityOf(undefined)).toBe('');
  });
});

describe('DPP aus dem Teilmodell', () => {
  const sm: Submodel = {
    id: 'sm',
    submodelElements: [
      prop('digitalProductPassportId', 'https://example.org/dpp/1'),
      prop('uniqueProductIdentifier', 'https://example.org/1'),
      prop('granularity', 'item'),
      prop('dppSchemaVersion', 'ENXXX:v1.0'),
      prop('dppStatus', 'Active'),
      prop('lastUpdate', '2025-08-22T03:12:00Z'),
      // anderes idShort, erkannt über die semanticId
      prop('Operator', 'gxx:ppp456789', 'https://admin-shell.io/idta/cds/economicOperatorId/1'),
      {
        modelType: 'SubmodelElementList',
        idShort: 'contentSpecificationIds',
        value: [prop('', 'https://admin-shell.io/idta/cds/nameplate/4'), prop('', '0173-1#01-AHF578#003')],
      },
    ],
  };

  it('liest alle Angaben, per idShort oder semanticId, und die Inhalte aus der Liste', () => {
    expect(dppFromSubmodel(sm)).toEqual({
      passportId: 'https://example.org/dpp/1',
      productId: 'https://example.org/1',
      granularity: 'Item',
      schemaVersion: 'ENXXX:v1.0',
      status: 'Active',
      lastUpdate: '2025-08-22T03:12:00Z',
      operatorId: 'gxx:ppp456789',
      facilityId: '',
      contentIds: ['https://admin-shell.io/idta/cds/nameplate/4', '0173-1#01-AHF578#003'],
    });
  });

  it('fehlende Pflichtangaben bleiben leer', () => {
    const m = dppFromSubmodel({ id: 'leer', submodelElements: [prop('dppStatus', 'Active')] });
    expect(m).toMatchObject({ passportId: '', productId: '', granularity: '', lastUpdate: '', operatorId: '', contentIds: [] });
  });

  it('erkennt das Teilmodell an der semanticId, ohne sie am Namen', () => {
    expect(isDppMetadataHint({ semanticId: 'https://admin-shell.io/idta/cds/dppMetadata/1/', name: 'X' })).toBe(true);
    expect(isDppMetadataHint({ semanticId: 'https://admin-shell.io/idta/cds/nameplate/4', name: 'DppMetadata' })).toBe(false);
    expect(isDppMetadataHint({ semanticId: '', name: 'DppMetadata' })).toBe(true);
    // eingestellte semanticId: nur sie zählt, die Vorgabe dann nicht mehr
    expect(isDppMetadataHint({ semanticId: 'urn:x:DPP/', name: 'X' }, 'urn:x:dpp')).toBe(true);
    expect(isDppMetadataHint({ semanticId: 'https://admin-shell.io/idta/cds/dppMetadata/1', name: 'X' }, 'urn:x:dpp')).toBe(false);
    expect(isDppMetadataHint({ semanticId: '', name: 'DppMetadata' }, 'urn:x:dpp')).toBe(true);
  });

  it('Inhalte vergleichen ohne Groß- und Kleinschreibung und Schrägstrich am Ende', () => {
    expect(inContent('HTTPS://admin-shell.io/idta/cds/nameplate/4/', ['https://admin-shell.io/idta/cds/nameplate/4'])).toBe(true);
    expect(inContent('', ['x'])).toBe(false);
  });
});
