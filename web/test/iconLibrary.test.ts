import { describe, expect, it } from 'vitest';
import { ICON_NAMES, defaultIcons } from '@axon-viewer/shared';
import { ICON_PATHS, iconFor, iconNameFor } from '../src/domain/iconLibrary';

describe('Symbole je semanticId', () => {
  const icons = defaultIcons();

  it('jeder Name der Bibliothek hat einen Pfad', () => {
    for (const n of ICON_NAMES) expect(ICON_PATHS[n], n).toMatch(/^M/);
    expect(new Set(Object.values(ICON_PATHS)).size).toBe(ICON_NAMES.length);
  });

  it('nimmt die Zuordnung, Groß- und Kleinschreibung und Schrägstrich am Ende egal', () => {
    expect(iconNameFor('https://admin-shell.io/idta/nameplate/3/0/Nameplate', icons)).toBe('id-card');
    expect(iconNameFor('HTTPS://admin-shell.io/idta/nameplate/3/0/nameplate/', icons)).toBe('id-card');
    expect(iconNameFor('0173-1#01-AHE582#003', icons)).toBe('bell-alert');
  });

  it('fällt ohne Zuordnung und ohne semanticId auf die Vorgabe zurück', () => {
    expect(iconNameFor('urn:unbekannt', icons)).toBe('cube');
    expect(iconNameFor(undefined, { ...icons, default: 'factory' })).toBe('factory');
    expect(iconFor('', icons)).toBe(ICON_PATHS.cube);
  });
});
