import { describe, expect, it } from 'vitest';
import { defaultHeader, defaultTiles, type HeaderSettings } from '@axon-viewer/shared';
import { headerPending, headerUses, hintFor, isHeaderSource, submodelName, waitingSlots } from '../src/domain/submodelHint';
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
  const tiles = defaultTiles();
  const np = hintFor(ref('https://x/sm/Nameplate?itemId=1'), tiles)!;
  const docs = hintFor(ref('https://x/sm/HandoverDocumentation?itemId=1'), tiles)!;
  const tech = hintFor(ref('https://x/sm/TechnicalData?itemId=1'), tiles)!;
  const co2 = hintFor(ref('https://x/sm/CarbonFootprint?itemId=1'), tiles)!;
  const pcn = hintFor(ref('https://x/sm/ProductChangeNotifications?itemId=1', '0173-1#01-AHE582#003'), tiles)!;
  const noKpis = (): HeaderSettings => ({ ...defaultHeader(), kpis: [] });

  it('Vorgabekopf: alle vier Spezialkacheln liefern Kopf oder Kennzahl', () => {
    expect([np, docs, tech, co2, pcn].map((h) => isHeaderSource(h, defaultHeader()))).toEqual([true, true, true, true, false]);
  });

  it('ohne Kennzahlen braucht der Kopf nur das Typenschild', () => {
    expect([np, docs, tech, co2].map((h) => isHeaderSource(h, noKpis()))).toEqual([true, false, false, false]);
  });

  it('ohne automatische Kopfwerte auch das Typenschild nicht', () => {
    const header = { ...noKpis(), line1: { mode: 'none' as const }, line2: { mode: 'none' as const }, title: { mode: 'fixed' as const, text: { en: 'X', de: 'X' } }, serial: { mode: 'none' as const } };
    expect(isHeaderSource(np, header)).toBe(false);
  });

  it('automatische Seriennummer allein holt kein Typenschild (sie ist die Item-ID)', () => {
    const header = { ...noKpis(), line1: { mode: 'none' as const }, line2: { mode: 'none' as const }, title: { mode: 'none' as const }, serial: { mode: 'auto' as const } };
    expect(isHeaderSource(np, header)).toBe(false);
  });

  it('eingebaute Kennzahl holt genau ihre Spezialkachel', () => {
    const header = { ...noKpis(), line1: { mode: 'none' as const }, line2: { mode: 'none' as const }, title: { mode: 'none' as const }, serial: { mode: 'none' as const } };
    header.kpis = [{ label: { en: '', de: '' }, source: { type: 'co2' } }];
    expect([np, docs, tech, co2].map((h) => isHeaderSource(h, header))).toEqual([false, false, false, true]);
    expect(headerUses(co2, header)).toEqual(['Kennzahl CO₂']);
  });

  it('headerPending: nur ladende Kopfquellen halten den Kopf an', () => {
    const header = noKpis();
    expect(headerPending([{ hint: np, loading: true }, { hint: docs, loading: false }], header)).toBe(true);
    expect(headerPending([{ hint: np, loading: false }, { hint: docs, loading: true }], header)).toBe(false);
  });

  it('waitingSlots: nur Plätze, deren genanntes Teilmodell lädt; ohne Angabe zählen die Kopfquellen', () => {
    const header = { ...noKpis(), title: { mode: 'aas' as const, submodel: tech.semanticId || tech.name, property: 'X' }, line1: { mode: 'aas' as const, submodel: '', property: 'ManufacturerName' } };
    const at = (loading: unknown[]) => [...waitingSlots([np, docs, tech].map((hint) => ({ hint, loading: loading.includes(hint) })), header)];
    expect(at([])).toEqual([]);
    expect(at([tech])).toEqual(['line1', 'title']);
    // eine aufgeklappte Kachel, die der Kopf nicht braucht, leert keinen Platz
    expect(at([docs])).toEqual([]);
    // automatische Plätze warten nie
    expect([...waitingSlots([{ hint: np, loading: true }], noKpis())]).toEqual([]);
  });

  it('AAS-Fundstelle holt ihr Teilmodell über semanticId oder idShort', () => {
    const header = noKpis();
    header.kpis.push({ label: { en: '', de: '' }, source: { type: 'aas', submodel: 'https://neoception.com/test/us11381/sm/Units/semantic', property: 'X' } });
    const hints = (rc.shell.submodels as Reference[]).map((r) => hintFor(r, tiles)!);
    expect(hints.map((h) => isHeaderSource(h, header))).toEqual([false, true, false, false, true]);
    expect(headerUses(np, header)).toEqual(['Zeile 1', 'Zeile 2', 'Titel']);
  });
});
