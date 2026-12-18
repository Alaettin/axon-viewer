import { describe, expect, it } from 'vitest';
import { changedSections, countChanges, defaultConfig, type ViewerConfig } from '../src/index';

const base = (): ViewerConfig => {
  const c = defaultConfig();
  c.icons.bySemanticId = [
    { semanticId: 'urn:a', icon: 'leaf' },
    { semanticId: 'urn:b', icon: 'chip' },
    { semanticId: 'urn:c', icon: 'plug' },
  ];
  return c;
};

describe('countChanges', () => {
  it('meldet 0 für gleiche Fassungen', () => {
    expect(countChanges(base(), base())).toBe(0);
    expect(changedSections(base(), base())).toEqual([]);
  });

  it('zählt jedes geänderte Feld einmal, ein Sprachpaar als ein Feld', () => {
    const next = base();
    next.branding.primary = '#123456';
    next.sectionHead.title = { de: 'Neu', en: 'New' };
    expect(countChanges(base(), next)).toBe(2);
    expect(changedSections(base(), next)).toEqual(['branding', 'sectionHead']);
  });

  it('zählt Hinzufügen, Entfernen und Ändern in Listen je Eintrag', () => {
    const removed = base();
    removed.icons.bySemanticId.splice(0, 1);
    expect(countChanges(base(), removed)).toBe(1);
    // zwei entfernt: zwei Änderungen (ein einzelnes Entfernen fiele sonst als „umsortiert“ auf 1)
    removed.icons.bySemanticId.splice(0, 1);
    expect(countChanges(base(), removed)).toBe(2);

    const added = base();
    added.icons.bySemanticId.push({ semanticId: 'urn:d', icon: 'cube' });
    expect(countChanges(base(), added)).toBe(1);

    const edited = base();
    edited.icons.bySemanticId[1]!.icon = 'cube';
    expect(countChanges(base(), edited)).toBe(1);

    const reordered = base();
    reordered.icons.bySemanticId.reverse();
    expect(countChanges(base(), reordered)).toBe(1);
  });

  it('zählt die abgeleitete Vorlage nicht mit', () => {
    const next = base();
    next.branding.preset = 'something-else';
    expect(countChanges(base(), next)).toBe(0);
  });
});
