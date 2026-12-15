import { describe, expect, it } from 'vitest';
import {
  PRESETS,
  aasIdFor,
  base64Url,
  contrastRatio,
  defaultConfig,
  onColor,
  suggestAasIdTemplate,
  viewerConfigSchema,
} from '../src/index';

describe('Schalenkennung', () => {
  it('setzt die Item-ID in die Vorlage ein', () => {
    expect(aasIdFor('https://viewer-rc.test.dti.neoception.dev/aas?itemId={itemId}', 'VNDP77EV202504291')).toBe(
      'https://viewer-rc.test.dti.neoception.dev/aas?itemId=VNDP77EV202504291',
    );
  });

  it('maskiert Sonderzeichen der Item-ID, damit sie die Abfrage nicht aufbricht', () => {
    expect(aasIdFor('https://v.example/aas?itemId={itemId}', 'A B&x=1')).toBe(
      'https://v.example/aas?itemId=A%20B%26x%3D1',
    );
  });

  it('kodiert base64url ohne Auffüllung, wie rc es annimmt', () => {
    // Wert live gegen rc.test geprüft (200 am 15.12.2026)
    expect(base64Url('https://viewer-rc.test.dti.neoception.dev/aas?itemId=VNDP77EV202504291')).toBe(
      'aHR0cHM6Ly92aWV3ZXItcmMudGVzdC5kdGkubmVvY2VwdGlvbi5kZXYvYWFzP2l0ZW1JZD1WTkRQNzdFVjIwMjUwNDI5MQ',
    );
  });

  it('schlägt die Vorlage aus der Base URL vor', () => {
    expect(suggestAasIdTemplate('https://rc.test.dti.neoception.dev/')).toBe(
      'https://viewer-rc.test.dti.neoception.dev/aas?itemId={itemId}',
    );
    expect(suggestAasIdTemplate('kein url')).toBeNull();
  });
});

describe('Kontrast', () => {
  it('rechnet WCAG-Verhältnisse', () => {
    expect(contrastRatio('#FFFFFF', '#000000')).toBeCloseTo(21, 5);
    expect(contrastRatio('#00A587', '#FFFFFF')).toBeCloseTo(3.08, 1);
  });

  it('wählt dunkle Schrift auf Gelb', () => {
    expect(onColor('#FFCC00').isWhite).toBe(false);
    expect(onColor('#164194').isWhite).toBe(true);
  });
});

describe('Vorlagen und Vorgaben', () => {
  it('jede Vorlage ergibt eine gültige Konfiguration', () => {
    for (const p of PRESETS) {
      const cfg = defaultConfig();
      cfg.branding = { ...cfg.branding, preset: p.id, ...p.values };
      expect(viewerConfigSchema.safeParse(cfg).success, p.id).toBe(true);
    }
  });

  it('Vorlagen nennen keine Firma', () => {
    const verboten = /ziehl|abegg|wago|harting|lenze|pepperl|fuchs|ifm/i;
    for (const p of PRESETS) expect(p.name).not.toMatch(verboten);
  });

  it('weist Konfiguration ohne Ansicht ab', () => {
    const cfg = defaultConfig();
    cfg.views = { standard: false, expert: false, poweredBy: true };
    expect(viewerConfigSchema.safeParse(cfg).success).toBe(false);
  });
});

describe('buttonTextColor', () => {
  it('lässt Weiß auf dem AXON-Grün wie im Design System', async () => {
    const { buttonTextColor } = await import('../src/theme');
    expect(buttonTextColor('#00A587').isWhite).toBe(true);
  });
  it('nimmt Dunkel auf hellem Gelb', async () => {
    const { buttonTextColor } = await import('../src/theme');
    expect(buttonTextColor('#FFCC00').isWhite).toBe(false);
  });
});
