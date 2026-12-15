import { describe, expect, it } from 'vitest';
import { initialLocale } from '../src/plugins/i18n';
import { pickLang } from '../src/domain/aasHelpers';

describe('Sprache der Oberfläche', () => {
  it('nimmt die gemerkte Wahl zuerst', () => {
    expect(initialLocale('de', ['en-US'])).toBe('de');
  });
  it('nimmt sonst die erste passende Browsersprache', () => {
    expect(initialLocale(null, ['fr-FR', 'de-AT', 'en'])).toBe('de');
  });
  it('fällt auf Englisch zurück', () => {
    expect(initialLocale(null, ['fr-FR', 'tr'])).toBe('en');
    expect(initialLocale('xx', [])).toBe('en');
  });
});

describe('Sprache der AAS-Inhalte', () => {
  const list = [
    { language: 'fr', text: 'Plaque' },
    { language: 'de', text: 'Typenschild' },
    { language: 'en', text: 'Nameplate' },
  ];
  it('nimmt die gewählte Sprache', () => {
    expect(pickLang(list, 'de')).toBe('Typenschild');
  });
  it('fällt auf Englisch zurück, nicht auf Deutsch', () => {
    expect(pickLang(list, 'tr')).toBe('Nameplate');
  });
  it('nimmt sonst den ersten Eintrag', () => {
    expect(pickLang([{ language: 'fr', text: 'Plaque' }, { language: 'de', text: 'Typenschild' }], 'en')).toBe('Plaque');
  });
});
