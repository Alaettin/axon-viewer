import { describe, expect, it } from 'vitest';
import { defaultHeader, defaultTiles } from '@axon-viewer/shared';
import { hintFor, isHeaderSource, submodelName } from '../src/domain/submodelHint';
import type { Reference } from '../src/domain/aasTypes';
import rc from './fixtures/rc-VNDP77EV202504291.json';

const ref = (id: string, semanticId?: string): Reference => ({
  type: 'ModelReference',
  keys: [{ type: 'Submodel', value: id }],
  ...(semanticId ? { referredSemanticId: { type: 'ExternalReference', keys: [{ type: 'GlobalReference', value: semanticId }] } } : {}),
});

describe('submodelName', () => {
  it('liest den Namen aus dem Axon-Schema', () => {
    expect(submodelName('https://viewer-rc.test.dti.neoception.dev/at/sm/HandoverDocumentation?itemId=X')).toBe('HandoverDocumentation');
  });
  it('nimmt sonst den letzten Pfad- oder URN-Teil', () => {
    expect(submodelName('https://example.com/ids/sm/1234/TechnicalData/')).toBe('TechnicalData');
    expect(submodelName('urn:example:submodel:CarbonFootprint')).toBe('CarbonFootprint');
  });
});

describe('hintFor', () => {
  const tiles = defaultTiles();

  it('erkennt die Spezialkacheln der rc-Schale über referredSemanticId', () => {
    const kinds = (rc.shell.submodels as Reference[]).map((r) => hintFor(r, tiles)?.kind ?? null);
    expect(kinds).toEqual([null, 'nameplate', 'handover', null, null]);
  });

  it('fällt ohne referredSemanticId auf den Namen zurück', () => {
    expect(hintFor(ref('https://x/sm/TechnicalData?itemId=1'), tiles)?.kind).toBe('technical');
    expect(hintFor(ref('https://x/sm/Nameplate?itemId=1'), { ...tiles, nameplate: [] })?.kind).toBeNull();
  });

  it('eine fremde semanticId schlägt den passenden Namen', () => {
    expect(hintFor(ref('https://x/sm/Nameplate?itemId=1', 'https://example.com/eigenes/typenschild'), tiles)?.kind).toBeNull();
  });
});

describe('isHeaderSource', () => {
  it('Spezialkacheln und Fundstellen aus dem Kopf laden sofort, der Rest nicht', () => {
    const header = defaultHeader();
    header.kpis.push({ label: { en: '', de: '' }, source: { type: 'aas', submodel: 'https://neoception.com/test/us11381/sm/Units/semantic', property: 'X' } });
    const hints = (rc.shell.submodels as Reference[]).map((r) => hintFor(r, defaultTiles())!);
    expect(hints.map((h) => isHeaderSource(h, header))).toEqual([false, true, true, false, true]);
  });
});
