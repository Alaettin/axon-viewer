import { describe, expect, it } from 'vitest';
import { defaultHeader } from '@axon-viewer/shared';
import { buildStandardModel } from '../src/domain/standardModel';
import type { AssetAdministrationShell, Submodel } from '../src/domain/aasTypes';
import rc from './fixtures/rc-VNDP77EV202504291.json';
import pf from './fixtures/pf-181363.json';
import synthetic from './fixtures/synthetic-idta.json';

type Fixture = { shell: AssetAdministrationShell; submodels: Submodel[] };
const RC = 'https://rc.test.dti.neoception.dev';
const PF = 'https://pf.test.dti.neoception.dev';

describe('Standard-Ansicht aus echten Daten (rc, VNDP77EV202504291)', () => {
  const { shell, submodels } = rc as unknown as Fixture;
  const m = buildStandardModel(shell, submodels, { baseUrl: RC, locale: 'de', itemId: 'VNDP77EV202504291', today: '2026-12-15' });

  it('füllt den Kopf aus dem Typenschild', () => {
    expect(m.hero.manufacturer).toBe('VoltaNova GmbH');
    expect(m.hero.serial).toBe('VNDP77EV202504291');
  });


  it('gibt Asset-ID und assetKind für den ID-Link-Rahmen weiter', () => {
    expect(m.hero.assetId).toBe('https://viewer-rc.test.dti.neoception.dev/at/VNDP77EV202504291');
    expect(m.hero.assetKind).toBe('Instance');
  });

  it('lässt URLs als Kennzeichnungsnamen weg', () => {
    const names = m.nameplate!.markings.map((x) => x.name);
    expect(names).toContain('CE marking');
    expect(names.some((n) => n.includes('https://'))).toBe(false);
  });

  it('zählt die Dokumente und baut Dateilinks über /attachment', () => {
    expect(m.documents?.total).toBe(2);
    const relativ = m.documents!.items.find((d) => d.href?.startsWith(RC));
    if (relativ) expect(relativ.href).toMatch(/\/submodel-elements\/Documents%5B\d%5D\.DocumentVersions%5B0%5D\.DigitalFiles%5B0%5D\/attachment$/);
    expect(m.kpis.find((k) => k.key === 'documents')?.value).toBe('2');
  });

  it('erfindet keine Kacheln für fehlende Teilmodelle', () => {
    expect(m.technical).toBeUndefined();
    expect(m.carbon).toBeUndefined();
  });

  it('zeigt unbekannte Teilmodelle als schlichte Kachel', () => {
    expect(m.others.map((o) => o.idShort)).toEqual(expect.arrayContaining(['US11381_Units']));
  });
});

describe('Standard-Ansicht aus echten Daten (pf, 181363)', () => {
  const { shell, submodels } = pf as unknown as Fixture;
  const m = buildStandardModel(shell, submodels, { baseUrl: PF, locale: 'de', itemId: '181363', today: '2026-12-15' });

  it('liest Technische Daten ohne Doppelungen und findet die Schutzart', () => {
    expect(m.technical!.total).toBeGreaterThan(5);
    const labels = m.technical!.items.map((i) => i.label);
    expect(new Set(labels).size).toBe(labels.length);
    expect(m.kpis.find((k) => k.key === 'protection')?.value).toBe('IP20');
  });

  it('nimmt Text in der Sprache der Oberfläche', () => {
    expect(m.hero.family).toBe('Signaltrenner');
  });

  it('übernimmt absolute Dateilinks unverändert', () => {
    expect(m.documents!.items[0]!.href).toMatch(/^https:\/\/files\.pepperl-fuchs\.com\//);
    expect(m.documents!.items[0]!.kind).toBe('PDF');
    expect(m.documents!.items[0]!.languages).toBe('DE · EN');
  });

  it('zeigt die PCN als schlichte Baumkachel, nicht als Lebenszyklus', () => {
    expect(m.others.map((o) => o.idShort)).toContain('ProductChangeNotifications');
  });

  it('zeigt das Baujahr aus dem Herstelldatum', () => {
    expect(m.kpis.find((k) => k.key === 'year')?.value).toBe('2026');
  });
});

describe('Standard-Ansicht aus nachgebauten IDTA-Teilmodellen', () => {
  // Keine Instanz liefert CarbonFootprint, ContactInformation und HierarchicalStructures,
  // daher nach den IDTA-Vorlagen 02023, 02002 und 02011 nachgebaut.
  const { shell, submodels } = synthetic as unknown as Fixture;
  const m = buildStandardModel(shell, submodels, { baseUrl: RC, locale: 'de', itemId: 'X1', today: '2026-12-15' });

  it('summiert den CO2-Fußabdruck', () => {
    expect(m.carbon?.total).toBe('5,19');
    expect(m.carbon?.parts.map((p) => p.kind)).toEqual(['pcf', 'tcf']);
    expect(m.kpis.find((k) => k.key === 'co2')?.value).toBe('5,19');
  });

  it('zeigt Kontakt und Aufbau als schlichte Baumkacheln: nur vier Spezialkacheln', () => {
    expect(Object.keys(m).filter((k) => !['hero', 'kpis', 'others'].includes(k)).sort()).toEqual(['carbon']);
    const ids = m.others.map((o) => o.idShort);
    expect(ids.some((i) => /Contact/i.test(i))).toBe(true);
    expect(ids.some((i) => /Hierarch/i.test(i))).toBe(true);
  });

  it('je Art genau eine Spezialkachel, ein zweiter CO₂-Fußabdruck wird Baum', () => {
    const cf = submodels.find((s) => s.id === m.carbon!.submodelId)!;
    const copy = { ...cf, id: `${cf.id}-2`, idShort: 'CarbonFootprint2' };
    const m2 = buildStandardModel(shell, [...submodels, copy], { baseUrl: RC, locale: 'de', itemId: 'X1' });
    expect(m2.carbon!.submodelId).toBe(cf.id);
    expect(m2.others.map((o) => o.submodelId)).toContain(copy.id);
  });
});

describe('Kopf während des Ladens', () => {
  const { shell } = rc as unknown as Fixture;
  const ctx = { baseUrl: RC, locale: 'de', itemId: 'VNDP77EV202504291' };

  it('Titel mit AAS-Fundstelle: kein Zwischenwert aus dem Typenschild, solange ihr Teilmodell lädt', () => {
    const { submodels } = rc as unknown as Fixture;
    const units = submodels.find((s) => s.idShort === 'US11381_Units')!;
    // Das Fixture hat keine Produktbezeichnung; ohne sie gäbe es keinen Zwischenwert, der aufblitzen könnte
    const others = submodels
      .filter((s) => s !== units)
      .map((s) => (s.idShort === 'Nameplate' ? { ...s, submodelElements: [...s.submodelElements!, { modelType: 'Property', idShort: 'ManufacturerProductDesignation', value: 'Ersatztitel' }] } : s));
    const el = units.submodelElements!.find((e) => e.modelType === 'Property')!;
    const header = { ...defaultHeader(), title: { mode: 'aas' as const, submodel: 'US11381_Units', property: el.idShort! } };
    const waiting = { ...ctx, header, headerPending: true, waitingSlots: new Set(['title'] as const) };
    expect(buildStandardModel(shell, others, waiting).hero.designation).toBeUndefined();
    // die übrigen Plätze warten nicht mit
    expect(buildStandardModel(shell, others, waiting).hero.manufacturer).toBeTruthy();
    expect(buildStandardModel(shell, [...others, units], { ...ctx, header }).hero.designation).toContain(String(el.value));
    // liefert die Fundstelle nichts, greift nach dem Laden die eingebaute Regel
    expect(buildStandardModel(shell, others, { ...ctx, header }).hero.designation).toBe('Ersatztitel');
  });

  it('setzt keinen idShort ein, solange eine Kopfquelle lädt; die Seriennummer ist sofort die Item-ID', () => {
    const m = buildStandardModel(shell, [], { ...ctx, headerPending: true });
    expect(m.hero.designation).toBeUndefined();
    expect(m.hero.serial).toBe('VNDP77EV202504291');
    // Die Asset-ID kommt aus der Schale und steht sofort
    expect(m.hero.assetId).toBe(shell.assetInformation.globalAssetId);
    expect(m.hero.pending).toBe(true);
  });

  it('fällt erst nach dem Laden auf idShort und Item-ID zurück', () => {
    const m = buildStandardModel(shell, [], ctx);
    expect(m.hero.designation).toBe(shell.idShort);
    expect(m.hero.serial).toBe('VNDP77EV202504291');
    expect(m.hero.pending).toBe(false);
  });
});
