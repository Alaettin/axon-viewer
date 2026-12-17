import { describe, expect, it } from 'vitest';
import { defaultTiles } from '@axon-viewer/shared';
import { buildStandardModel } from '../src/domain/standardModel';
import { hintFor } from '../src/domain/submodelHint';
import { buildTileList, humanize, type TileSource } from '../src/domain/tileList';
import type { AssetAdministrationShell, Reference, Submodel } from '../src/domain/aasTypes';
import rc from './fixtures/rc-VNDP77EV202504291.json';

const shell = rc.shell as unknown as AssetAdministrationShell;
const submodels = rc.submodels as unknown as Submodel[];
const hints = (shell.submodels as Reference[]).map((r) => hintFor(r, defaultTiles())!);
const ctx = { baseUrl: 'https://rc.test.dti.neoception.dev', locale: 'de', itemId: 'VNDP77EV202504291' };

function sources(loaded: (id: string) => boolean): TileSource[] {
  return hints.map((hint) => ({ id: hint.id, hint, loaded: loaded(hint.id), loading: !loaded(hint.id) }));
}

describe('buildTileList', () => {
  it('alles geladen: Spezialkacheln vorne, übrige in Schalenreihenfolge', () => {
    const model = buildStandardModel(shell, submodels, ctx);
    const list = buildTileList(sources(() => true), model);
    expect(list.map((e) => e.special ?? e.name)).toEqual(['nameplate', 'handover', 'ProductChangeNotifications', 'Bug11416_Listen', 'US11381_Units']);
    expect(list.every((e) => e.state === 'ready')).toBe(true);
    expect(list.filter((e) => !e.special).every((e) => !!e.other)).toBe(true);
  });

  it('vor dem Laden ordnet die Schale die erwarteten Spezialkacheln schon richtig ein', () => {
    const loaded = new Set(submodels.filter((s) => s.idShort === 'Nameplate').map((s) => s.id));
    const model = buildStandardModel(shell, submodels.filter((s) => loaded.has(s.id)), ctx);
    const list = buildTileList(sources((id) => loaded.has(id)), model);
    expect(list.map((e) => [e.kind, e.state])).toEqual([
      ['nameplate', 'ready'],
      ['handover', 'loading'],
      [null, 'loading'],
      [null, 'loading'],
      [null, 'loading'],
    ]);
  });
});

describe('humanize', () => {
  it('trennt Wörter', () => {
    expect(humanize('HandoverDocumentation')).toBe('Handover Documentation');
    expect(humanize('US11381_Units')).toBe('US11381 Units');
  });
});
