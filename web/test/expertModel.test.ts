import { describe, expect, it } from 'vitest';
import type { Submodel } from '../src/domain/aasTypes';
import { countElements, elementAt, metadataOf, nodeKey, pathsOf, valueOnly, visibleTree } from '../src/domain/expertModel';
import rc from './fixtures/rc-VNDP77EV202504291.json';

const submodels = (rc as unknown as { submodels: Submodel[] }).submodels;
const nameplate = submodels.find((s) => s.idShort === 'Nameplate')!;

describe('Baum', () => {
  it('zeigt zugeklappt nur die Teilmodelle', () => {
    const rows = visibleTree(submodels, new Set());
    expect(rows.map((r) => r.badge)).toEqual(['SM', 'SM', 'SM', 'SM', 'SM']);
  });

  it('klappt ein Teilmodell auf und zählt Listen mit Index', () => {
    const rows = visibleTree(submodels, new Set([nodeKey(nameplate.id, ''), nodeKey(nameplate.id, 'Markings')]));
    const markings = rows.filter((r) => r.path.startsWith('Markings['));
    expect(markings[0]).toMatchObject({ path: 'Markings[0]', label: '[0]', depth: 2, badge: 'SMC' });
  });

  it('filtert nach idShort und zeigt die Vorfahren', () => {
    const rows = visibleTree(submodels, new Set(), 'serialnumber');
    expect(rows.map((r) => r.label)).toEqual(['Nameplate', 'SerialNumber']);
  });

  it('filtert nach semanticId', () => {
    const rows = visibleTree(submodels, new Set(), '61987#ABA951');
    expect(rows.at(-1)?.label).toBe('SerialNumber');
  });

  it('zählt alle Elemente', () => {
    expect(countElements(submodels)).toBeGreaterThan(30);
  });
});

describe('Pfade und Serialisierungen', () => {
  it('findet ein Element über seinen idShortPath', () => {
    expect(elementAt(nameplate, 'Markings[1].MarkingName')?.value).toBe('CE marking');
  });

  it('serialisiert ValueOnly nach Part 2', () => {
    const mlp = elementAt(nameplate, 'ManufacturerName')!;
    expect(valueOnly(mlp)).toEqual(expect.arrayContaining([{ de: 'VoltaNova GmbH' }]));
    const marking = elementAt(nameplate, 'Markings[1]')!;
    expect(valueOnly(marking)).toMatchObject({ MarkingName: 'CE marking' });
  });

  it('lässt in $metadata die Werte weg', () => {
    const md = metadataOf(elementAt(nameplate, 'SerialNumber')!);
    expect(md).not.toHaveProperty('value');
    expect(md).toHaveProperty('valueType');
  });

  it('listet $path mit Nachfahren', () => {
    const p = pathsOf(elementAt(nameplate, 'Markings')!, 'Markings');
    expect(p.slice(0, 3)).toEqual(['Markings', 'Markings[0]', 'Markings[0].MarkingName']);
  });
});

describe('Pfade', () => {
  it('parentPath kürzt um das letzte Glied', async () => {
    const { parentPath } = await import('../src/domain/expertModel');
    expect(parentPath('Documents[0].DocumentVersions[1].Title')).toBe('Documents[0].DocumentVersions[1]');
    expect(parentPath('Documents[0]')).toBe('Documents');
    expect(parentPath('Documents')).toBe('');
    expect(parentPath('')).toBe('');
  });
  it('ancestorKeys enthält Teilmodell und alle Container', async () => {
    const { ancestorKeys, nodeKey } = await import('../src/domain/expertModel');
    expect(ancestorKeys('sm', 'A.B[0].C')).toEqual([nodeKey('sm', ''), nodeKey('sm', 'A.B[0]'), nodeKey('sm', 'A.B'), nodeKey('sm', 'A')]);
  });
});
