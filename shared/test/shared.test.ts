import { describe, expect, it } from 'vitest';
import {
  PRESETS,
  linkUrlIn,
  type FooterLink,
  base64Url,
  contrastRatio,
  defaultConfig,
  onColor,
  isBuiltinPreset,
  publishProblems,
  dtiIds,
  idDomainFromTemplate,
  resolveIdDomain,
  textIn,
  viewerConfigSchema,
} from '../src/index';

describe('Schalenkennung', () => {
  it('bildet die Kennungen aus ID-Domain und Item-ID wie Axon Core', () => {
    expect(dtiIds('https://viewer-lapp.dti.neoception.dev/', 'ABC123')).toEqual({
      assetId: 'https://viewer-lapp.dti.neoception.dev/ABC123',
      aasId: 'https://viewer-lapp.dti.neoception.dev/aas?itemId=ABC123',
      submodelId: 'https://viewer-lapp.dti.neoception.dev/sm/ProductChangeNotifications?itemId=ABC123',
      dppId: 'https://viewer-lapp.dti.neoception.dev/dpp?itemId=ABC123',
    });
    // rc: so meldet Axon Core die Kennungen selbst (15.12.2026), Abfrage liefert 200
    expect(dtiIds('https://viewer-rc.test.dti.neoception.dev/at', 'VNDP77EV202504291')).toEqual({
      assetId: 'https://viewer-rc.test.dti.neoception.dev/at/VNDP77EV202504291',
      aasId: 'https://viewer-rc.test.dti.neoception.dev/at/aas?itemId=VNDP77EV202504291',
      submodelId: 'https://viewer-rc.test.dti.neoception.dev/at/sm/ProductChangeNotifications?itemId=VNDP77EV202504291',
      dppId: 'https://viewer-rc.test.dti.neoception.dev/at/dpp?itemId=VNDP77EV202504291',
    });
  });

  it('maskiert Sonderzeichen der Item-ID, damit sie die Abfrage nicht aufbricht', () => {
    expect(dtiIds('https://v.example', 'A B&x=1').aasId).toBe('https://v.example/aas?itemId=A%20B%26x%3D1');
  });

  it('kodiert base64url ohne Auffüllung, wie rc es annimmt', () => {
    // Wert live gegen rc.test geprüft (200 am 15.12.2026)
    expect(base64Url('https://viewer-rc.test.dti.neoception.dev/aas?itemId=VNDP77EV202504291')).toBe(
      'aHR0cHM6Ly92aWV3ZXItcmMudGVzdC5kdGkubmVvY2VwdGlvbi5kZXYvYWFzP2l0ZW1JZD1WTkRQNzdFVjIwMjUwNDI5MQ',
    );
  });

  it('nimmt bei leerer ID-Domain die eigene Adresse des Viewers', () => {
    expect(resolveIdDomain('', 'https://viewer-rc.test.dti.neoception.dev')).toBe('https://viewer-rc.test.dti.neoception.dev');
    expect(resolveIdDomain('  ', 'http://localhost:3240')).toBe('http://localhost:3240');
    expect(resolveIdDomain('https://viewer-lapp.dti.neoception.dev/', 'http://localhost:3240')).toBe('https://viewer-lapp.dti.neoception.dev');
  });

  it('liest die Domain aus der früheren Vorlage', () => {
    expect(idDomainFromTemplate('https://viewer-rc.test.dti.neoception.dev/aas?itemId={itemId}')).toBe('https://viewer-rc.test.dti.neoception.dev');
    expect(idDomainFromTemplate('https://v.example/x/y?id={itemId}')).toBe('https://v.example');
    expect(idDomainFromTemplate('')).toBe('');
  });

  it('veröffentlicht mit leerer ID-Domain, nicht mit einer ungültigen', () => {
    const cfg = defaultConfig();
    cfg.server.baseUrl = 'https://rc.test.dti.neoception.dev/';
    expect(publishProblems(cfg)).toEqual([]);
    cfg.server.idDomain = 'viewer-lapp ohne Schema';
    expect(publishProblems(cfg)).toHaveLength(1);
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
    cfg.views = { ...cfg.views, business: false, expert: false, dpp: false, default: 'business' };
    expect(viewerConfigSchema.safeParse(cfg).success).toBe(false);
  });

  it('weist eine abgeschaltete Standardansicht ab', () => {
    const cfg = defaultConfig();
    cfg.views = { ...cfg.views, business: true, expert: false, default: 'expert' };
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

describe('Migration älterer Konfigurationen', () => {
  // Stand der ersten Fassung (15.12.2026): eine Schrift, Powered by unter den Ansichten
  const alt = {
    server: { baseUrl: 'https://rc.test.dti.neoception.dev/', aasIdTemplate: 'https://viewer-rc.test.dti.neoception.dev/aas?itemId={itemId}', testItemId: 'VNDP77EV202504291' },
    branding: { preset: 'petrol', primary: '#00A587', hero: '#384B57', bg: '#FBFBFB', text: '#393939', link: '#384B57', font: 'Inter', headingWeight: '600', radius: '0', buttonShape: 'square', shadow: 'flat', logo: null, logoDark: null, favicon: null },
    views: { standard: true, expert: true, poweredBy: false },
  };

  it('macht aus der AAS-ID-Vorlage die ID-Domain', () => {
    const cfg = viewerConfigSchema.parse(alt);
    expect(cfg.server.idDomain).toBe('https://viewer-rc.test.dti.neoception.dev');
    expect('aasIdTemplate' in cfg.server).toBe(false);
  });

  it('macht aus font die getrennten Schriften und ergänzt die Typografie', () => {
    const cfg = viewerConfigSchema.parse(alt);
    expect(cfg.branding.headingFont).toBe('Inter');
    expect(cfg.branding.bodyFont).toBe('Inter');
    expect(cfg.branding).not.toHaveProperty('font');
    expect(cfg.branding.titleSize).toBe(72);
    expect(cfg.branding.showBanner).toBe(true);
  });

  it('verschiebt Powered by in die Fußzeile und ergänzt Kopf und Kacheln', () => {
    const cfg = viewerConfigSchema.parse(alt);
    expect(cfg.footer.poweredBy).toBe(false);
    expect(cfg.footer.enabled).toBe(false);
    expect(cfg.views).toEqual({ business: true, expert: true, dpp: false, default: 'business', loading: 'eager', layouts: { tiles: true, list: true, default: 'list' } });
    expect(cfg.header.title).toEqual({ mode: 'auto' });
    expect(cfg.tiles.nameplate[0]).toBe('https://admin-shell.io/idta/cds/nameplate/4');
  });

  it('macht aus der Standard-Ansicht die Business-Ansicht und wählt die Vorgabe passend', () => {
    const cfg = viewerConfigSchema.parse({ ...alt, views: { standard: false, expert: true } });
    expect(cfg.views).toEqual({ business: false, expert: true, dpp: false, default: 'expert', loading: 'eager', layouts: { tiles: true, list: true, default: 'list' } });
  });

  // Stand Runde 4 (17.12.2026): ohne Kopfvariante, Kachelvarianten, Darstellung, Entwicklermodus, Symbole
  it('ergänzt Gestaltungen, Darstellung, Entwicklermodus und Symbole mit den Vorgaben', () => {
    const r4 = { ...defaultConfig() } as Record<string, unknown>;
    const { variant: _v, ...header } = defaultConfig().header;
    const { layouts: _l, ...views } = defaultConfig().views;
    r4.header = header;
    r4.views = views;
    delete r4.tileVariants;
    delete r4.developer;
    delete r4.icons;
    const cfg = viewerConfigSchema.parse(r4);
    expect(cfg.header.variant).toBe('stage');
    expect(cfg.views.layouts).toEqual({ tiles: true, list: true, default: 'list' });
    expect(cfg.tileVariants).toEqual({ nameplate: 'card', technical: 'keyfigures', handover: 'grouped', carbon: 'bar' });
    expect(cfg.developer).toEqual({ enabled: false });
    expect(cfg.icons.default).toBe('cube');
    expect(cfg.icons.bySemanticId).toContainEqual({ semanticId: '0173-1#01-AHE582#003', icon: 'bell-alert' });
    expect(cfg.icons.bySemanticId).toContainEqual({ semanticId: 'https://admin-shell.io/idta/nameplate/3/0/Nameplate', icon: 'id-card' });
  });

  it('ergänzt DPP ausgeschaltet mit den Vorgaben der Norm', () => {
    const old = { ...defaultConfig(), views: { business: true, expert: true, default: 'business', loading: 'eager', layouts: { tiles: true, list: true, default: 'list' } } } as Record<string, unknown>;
    delete old.dpp;
    const cfg = viewerConfigSchema.parse(old);
    expect(cfg.views.dpp).toBe(false);
    expect(cfg.dpp).toMatchObject({ source: 'backoffice', schemaVersion: 'ENXXX:v1.0', status: 'Active', lastUpdate: '', economicOperatorId: '', facilityId: '' });
    expect(cfg.dpp.contentSpecificationIds).toContain('https://admin-shell.io/idta/cds/nameplate/4');
  });

  it('DPP: ältere Fassung ohne semanticId bekommt die Vorgabe, eigene bleibt, leere wird abgewiesen', () => {
    const cfg = defaultConfig();
    const { metadataSemanticId: _, ...oldDpp } = cfg.dpp;
    expect(viewerConfigSchema.parse({ ...cfg, dpp: { ...oldDpp, source: 'submodel' } }).dpp).toMatchObject({ source: 'submodel', metadataSemanticId: 'https://admin-shell.io/idta/cds/dppMetadata/1' });
    expect(viewerConfigSchema.parse({ ...cfg, dpp: { ...cfg.dpp, source: 'auto', metadataSemanticId: ' urn:x:dpp ' } }).dpp).toMatchObject({ source: 'auto', metadataSemanticId: 'urn:x:dpp' });
    expect(viewerConfigSchema.safeParse({ ...cfg, dpp: { ...cfg.dpp, metadataSemanticId: ' ' } }).success).toBe(false);
  });

  it('DPP: nur Datum oder leer, nur bekannte Quellen, Inhalte ohne Leere und Wiederholung', () => {
    const cfg = defaultConfig();
    const withDpp = (dpp: object) => viewerConfigSchema.safeParse({ ...cfg, dpp: { ...cfg.dpp, ...dpp } });
    expect(withDpp({ lastUpdate: '2026-12-17' }).success).toBe(true);
    expect(withDpp({ lastUpdate: '17.12.2026' }).success).toBe(false);
    expect(withDpp({ source: 'irgendwo' }).success).toBe(false);
    const r = withDpp({ contentSpecificationIds: [' a ', '', 'a', 'b'] });
    expect(r.success && r.data.dpp.contentSpecificationIds).toEqual(['a', 'b']);
  });

  it('DPP: Sprachkennungen ab Werk leer, ältere Fassung bekommt die leere Liste, nur Sprache-Land ohne Dubletten', () => {
    const cfg = defaultConfig();
    expect(cfg.dpp.languageTags).toEqual([]);
    const { languageTags: _, ...oldDpp } = cfg.dpp;
    expect(viewerConfigSchema.parse({ ...cfg, dpp: oldDpp }).dpp.languageTags).toEqual([]);
    const withTags = (languageTags: unknown) => viewerConfigSchema.safeParse({ ...cfg, dpp: { ...cfg.dpp, languageTags } });
    const ok = withTags([{ from: ' de ', to: 'de-DE' }, { from: 'en', to: 'en-GB' }]);
    expect(ok.success && ok.data.dpp.languageTags).toEqual([{ from: 'de', to: 'de-DE' }, { from: 'en', to: 'en-GB' }]);
    expect(withTags([{ from: 'de', to: 'de' }]).success).toBe(false);
    expect(withTags([{ from: 'de', to: 'Deutsch' }]).success).toBe(false);
    expect(withTags([{ from: '', to: 'de-DE' }]).success).toBe(false);
    expect(withTags([{ from: 'de', to: 'de-DE' }, { from: 'DE', to: 'de-AT' }]).success).toBe(false);
  });

  it('DPP als Standardansicht nur, wenn eingeschaltet; DPP allein genügt', () => {
    const cfg = defaultConfig();
    expect(viewerConfigSchema.safeParse({ ...cfg, views: { ...cfg.views, default: 'dpp' } }).success).toBe(false);
    expect(viewerConfigSchema.safeParse({ ...cfg, views: { ...cfg.views, business: false, expert: false, dpp: true, default: 'dpp' } }).success).toBe(true);
  });

  it('ergänzt die Überschrift über den Teilmodellen leer und begrenzt ihre Länge', () => {
    const old = { ...defaultConfig() } as Record<string, unknown>;
    delete old.sectionHead;
    expect(viewerConfigSchema.parse(old).sectionHead).toEqual({ eyebrow: { en: '', de: '' }, title: { en: '', de: '' } });
    const cfg = defaultConfig();
    expect(viewerConfigSchema.safeParse({ ...cfg, sectionHead: { ...cfg.sectionHead, title: { en: '', de: 'x'.repeat(301) } } }).success).toBe(false);
  });

  it('ergänzt die Hinweisleiste eingeschaltet mit Standardtext', () => {
    const old = { ...defaultConfig() } as Record<string, unknown>;
    delete old.pocBanner;
    expect(viewerConfigSchema.parse(old).pocBanner).toEqual({ enabled: true, text: { en: '', de: '' } });
    const cfg = defaultConfig();
    expect(viewerConfigSchema.parse({ ...cfg, pocBanner: { enabled: false, text: { en: '', de: 'Nur intern' } } }).pocBanner.enabled).toBe(false);
    expect(viewerConfigSchema.safeParse({ ...cfg, pocBanner: { enabled: 'ja', text: cfg.pocBanner.text } }).success).toBe(false);
  });

  it('weist unbekannte Symbole und abgeschaltete Standarddarstellung ab', () => {
    const cfg = defaultConfig();
    expect(viewerConfigSchema.safeParse({ ...cfg, icons: { ...cfg.icons, default: 'rakete' } }).success).toBe(false);
    expect(viewerConfigSchema.safeParse({ ...cfg, views: { ...cfg.views, layouts: { tiles: false, list: true, default: 'tiles' } } }).success).toBe(false);
    expect(viewerConfigSchema.safeParse({ ...cfg, icons: { ...cfg.icons, bySemanticId: [{ semanticId: 'x', icon: 'rakete' }] } }).success).toBe(false);
  });

  it('verwirft leere und wiederholte Symbolzeilen, statt den Entwurf abzuweisen', () => {
    const cfg = defaultConfig();
    const rows = [
      { semanticId: 'urn:a', icon: 'leaf' },
      { semanticId: '  ', icon: 'cube' },
      { semanticId: 'urn:a ', icon: 'chip' },
      { semanticId: 'urn:b', icon: 'chip' },
    ];
    const r = viewerConfigSchema.safeParse({ ...cfg, icons: { default: 'cube', bySemanticId: rows } });
    expect(r.success).toBe(true);
    expect(r.data!.icons.bySemanticId).toEqual([
      { semanticId: 'urn:a', icon: 'leaf' },
      { semanticId: 'urn:b', icon: 'chip' },
    ]);
  });
});

describe('Fußzeilen-Links je Sprache', () => {
  const link = (over: Partial<FooterLink>): FooterLink => ({ label: { en: '', de: '' }, url: 'https://example.com/all', urls: null, ...over });

  it('ältere Konfiguration ohne urls gilt als gemeinsame Adresse', () => {
    const raw = JSON.parse(JSON.stringify(defaultConfig()));
    raw.footer.legal = [{ label: { en: 'Imprint', de: 'Impressum' }, url: 'https://example.com/imprint' }];
    const parsed = viewerConfigSchema.parse(raw);
    expect(parsed.footer.legal[0]!.urls).toBeNull();
    expect(linkUrlIn(parsed.footer.legal[0]!, 'de')).toBe('https://example.com/imprint');
  });

  it('gemeinsame Adresse gilt in beiden Sprachen', () => {
    expect(linkUrlIn(link({}), 'de-DE')).toBe('https://example.com/all');
    expect(linkUrlIn(link({}), 'en')).toBe('https://example.com/all');
  });

  it('je Sprache: gewählte Sprache, sonst Englisch, sonst Deutsch; die gemeinsame zählt dann nicht', () => {
    const both = link({ urls: { en: 'https://example.com/en', de: 'https://example.com/de' } });
    expect(linkUrlIn(both, 'de')).toBe('https://example.com/de');
    expect(linkUrlIn(both, 'en')).toBe('https://example.com/en');
    expect(linkUrlIn(both, 'fr')).toBe('https://example.com/en');
    expect(linkUrlIn(link({ urls: { en: 'https://example.com/en', de: '' } }), 'de')).toBe('https://example.com/en');
    expect(linkUrlIn(link({ urls: { en: '', de: 'https://example.com/de' } }), 'en')).toBe('https://example.com/de');
    expect(linkUrlIn(link({ urls: { en: '', de: '' } }), 'de')).toBe('');
  });
});

describe('Social Media in der Fußzeile', () => {
  it('ist ab Werk leer; eine Liste aus Plattform und Adresse ist gültig', () => {
    const cfg = defaultConfig();
    expect(cfg.footer.social).toEqual([]);
    cfg.footer.social = [
      { network: 'tiktok', url: 'https://www.tiktok.com/@muster' },
      { network: 'linkedin', url: 'https://www.linkedin.com/company/muster' },
    ];
    expect(viewerConfigSchema.parse(cfg).footer.social.map((s) => s.network)).toEqual(['tiktok', 'linkedin']);
  });

  it('weist doppelte Plattform, leere Adresse, unbekannte Plattform und javascript: ab', () => {
    const bad = (social: unknown) => {
      const raw = JSON.parse(JSON.stringify(defaultConfig()));
      raw.footer.social = social;
      return viewerConfigSchema.safeParse(raw).success;
    };
    expect(bad([{ network: 'x', url: 'https://x.com/a' }, { network: 'x', url: 'https://x.com/b' }])).toBe(false);
    expect(bad([{ network: 'x', url: '' }])).toBe(false);
    expect(bad([{ network: 'myspace', url: 'https://example.com' }])).toBe(false);
    expect(bad([{ network: 'x', url: 'javascript:alert(1)' }])).toBe(false);
    expect(bad([{ network: 'x', url: 'https://x.com/a' }])).toBe(true);
  });

  it('ältere Konfiguration mit sechs festen Feldern: ausgefüllte werden zu Einträgen in alter Reihenfolge', () => {
    const raw = JSON.parse(JSON.stringify(defaultConfig()));
    raw.footer.social = { linkedin: 'https://www.linkedin.com/company/muster', youtube: '', x: '', instagram: 'https://www.instagram.com/muster', facebook: '', xing: 'https://www.xing.com/pages/muster' };
    expect(viewerConfigSchema.parse(raw).footer.social).toEqual([
      { network: 'linkedin', url: 'https://www.linkedin.com/company/muster' },
      { network: 'instagram', url: 'https://www.instagram.com/muster' },
      { network: 'xing', url: 'https://www.xing.com/pages/muster' },
    ]);
  });
});

describe('Eingaben, die in URLs oder Links landen', () => {
  it('lässt keinen javascript:-Link in die Fußzeile', () => {
    const cfg = defaultConfig();
    cfg.footer.legal = [{ label: { en: 'Imprint', de: '' }, url: 'javascript:alert(1)', urls: null }];
    expect(viewerConfigSchema.safeParse(cfg).success).toBe(false);
    cfg.footer.legal = [{ label: { en: 'Imprint', de: '' }, url: 'https://example.com/imprint', urls: null }];
    expect(viewerConfigSchema.safeParse(cfg).success).toBe(true);
  });

  it('prüft auch Adressen je Sprache auf javascript:', () => {
    const cfg = defaultConfig();
    cfg.footer.legal = [{ label: { en: 'Imprint', de: '' }, url: '', urls: { en: 'https://example.com/en', de: 'javascript:alert(1)' } }];
    expect(viewerConfigSchema.safeParse(cfg).success).toBe(false);
    cfg.footer.legal[0]!.urls!.de = 'https://example.com/de';
    expect(viewerConfigSchema.safeParse(cfg).success).toBe(true);
  });

  it('lässt nur Schriftnamen zu, nichts, was die Font-URL erweitert', () => {
    const cfg = defaultConfig();
    cfg.branding.headingFont = 'Inter&family=Evil';
    expect(viewerConfigSchema.safeParse(cfg).success).toBe(false);
    cfg.branding.headingFont = 'Playfair Display';
    expect(viewerConfigSchema.safeParse(cfg).success).toBe(true);
  });
});

describe('Texte in zwei Sprachen', () => {
  it('nimmt die gewählte Sprache, sonst Englisch, sonst Deutsch', () => {
    expect(textIn({ en: 'Serial', de: 'Seriennummer' }, 'de')).toBe('Seriennummer');
    expect(textIn({ en: 'Serial', de: '' }, 'de')).toBe('Serial');
    expect(textIn({ en: '', de: 'Nur deutsch' }, 'en')).toBe('Nur deutsch');
  });

  it('erkennt mitgelieferte Vorlagen', () => {
    expect(isBuiltinPreset('axon')).toBe(true);
    expect(isBuiltinPreset('c-abc123')).toBe(false);
  });
});
