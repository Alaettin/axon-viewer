import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { exampleAsset, EXAMPLE_ITEM_ID } from '../src/domain/exampleAsset';
import { buildStandardModel } from '../src/domain/standardModel';
import { buildTileList } from '../src/domain/tileList';
import { hintFor } from '../src/domain/submodelHint';
import { defaultTiles } from '@axon-viewer/shared';

const ORIGIN = 'https://viewer.example';

describe('Beispiel-Asset für die Vorschau', () => {
  const ex = exampleAsset(ORIGIN);
  for (const locale of ['de', 'en']) {
    const m = buildStandardModel(ex.shell, ex.submodels, { baseUrl: '', locale, itemId: ex.itemId, thumbnailUrl: ex.thumbnailUrl });

    it(`füllt den Kopf vollständig (${locale})`, () => {
      expect(m.hero.manufacturer).toBe('Musterwerk GmbH');
      expect(m.hero.family).toBeTruthy();
      expect(m.hero.designation).toMatch(/MU 400/);
      expect(m.hero.serial).toBe(ex.itemId);
      // ID-Link ist die Asset-ID, nicht die Produkt-URI aus dem Typenschild
      expect(m.hero.assetId).toBe(ex.shell.assetInformation.globalAssetId);
      expect(m.hero.thumbnailUrl).toBe(`${ORIGIN}/example/product.svg`);
      expect(m.kpis.map((k) => k.key)).toEqual(['documents', 'co2', 'protection', 'year']);
      expect(m.kpis.every((k) => k.value)).toBe(true);
    });

    it(`füllt Typenschild mit Logo, Anschrift und Kennzeichnungen (${locale})`, () => {
      const np = m.nameplate!;
      expect(np.logo).toBe(`${ORIGIN}/example/logo.svg`);
      expect(np.fields.length).toBeGreaterThanOrEqual(15);
      expect(np.address).toContain('Musterstadt');
      expect(np.markings.map((x) => x.name)).toEqual(['CE', 'UKCA', 'RoHS']);
    });

    it(`füllt Technische Daten mit allen Eckwerten und ECLASS-Kennungen (${locale})`, () => {
      const td = m.technical!;
      expect(td.highlights.map((h) => h.key)).toEqual(['protection', 'sil', 'temperature', 'voltage']);
      expect(td.highlights.find((h) => h.key === 'temperature')!.range).toEqual({ min: -20, max: 60, unit: '°C' });
      expect(td.groups.length).toBe(4);
      expect(td.groups.flatMap((g) => g.items).every((f) => f.eclass?.startsWith('0173-1#02-'))).toBe(true);
      expect(td.classifications.length).toBe(2);
      expect(td.images).toEqual([`${ORIGIN}/example/product.svg`]);
    });

    it(`füllt jedes Dokument mit Klasse, Sprachen, Datum, Vorschau und Datei (${locale})`, () => {
      const docs = m.documents!.items;
      expect(docs).toHaveLength(5);
      expect(new Set(docs.map((d) => d.classId!.slice(0, 2))).size).toBe(3);
      for (const d of docs) {
        expect(d.title && d.className && d.languages && d.date && d.version && d.preview && d.href).toBeTruthy();
        expect(d.kind).toBe('PDF');
      }
      expect(docs[0]!.files?.map((x) => x.language)).toEqual(['DE', 'EN', 'FR']);
      expect(docs[0]!.files![1]!.href).toBe(`${ORIGIN}/example/beispiel-en.pdf`);
      expect(docs.slice(1).every((d) => !d.files)).toBe(true);
    });

    it(`füllt den CO₂-Fußabdruck mit mehreren Phasen (${locale})`, () => {
      const c = m.carbon!;
      expect(c.parts).toHaveLength(4);
      expect(c.total).toMatch(/5[.,]19/);
      expect(c.reference && c.published && c.expires).toBeTruthy();
      expect(c.methods).toEqual(['ISO 14067']);
    });
  }

  it('zeigt die Herstellermitteilung als eigene Kachel neben den vier Spezialkacheln', () => {
    const m = buildStandardModel(ex.shell, ex.submodels, { baseUrl: '', locale: 'de', itemId: EXAMPLE_ITEM_ID });
    const tiles = buildTileList(
      (ex.shell.submodels ?? []).map((r, i) => ({ id: ex.submodels[i]!.id, hint: hintFor(r, defaultTiles())!, loaded: true, loading: false, error: undefined })),
      m,
    );
    expect(tiles.map((t) => t.special ?? t.other?.title)).toEqual(['nameplate', 'technical', 'handover', 'carbon', 'Herstellermitteilungen']);
  });

  it('jede Datei des Beispiels liegt unter web/public/example', () => {
    const urls = JSON.stringify(ex).match(/https:\/\/viewer\.example\/example\/[^"]+/g) ?? [];
    expect(urls.length).toBeGreaterThan(10);
    for (const u of new Set(urls)) {
      const name = u.split('/example/')[1]!;
      expect(existsSync(resolve(process.cwd(), 'public/example', name)), name).toBe(true);
    }
  });
});
