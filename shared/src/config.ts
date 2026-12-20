import { z } from 'zod';
import { idDomainFromTemplate } from './aasId';
import { ICON_NAMES } from './icons';

/** Feste Schriftliste als Rückfall, wenn die Google-Liste nicht erreichbar ist. Arial ist eine Systemschrift. */
export const FONTS = ['Raleway', 'Inter', 'Open Sans', 'Roboto', 'Source Sans 3', 'IBM Plex Sans', 'Poppins', 'Arial'] as const;
export const SYSTEM_FONTS: readonly string[] = ['Arial', 'Helvetica', 'Verdana', 'Georgia'];
export const FONT_WEIGHTS = ['300', '400', '500', '600', '700', '800', '900'] as const;
export const RADII = ['0', '4', '8', '16'] as const;
export const BUTTON_SHAPES = ['square', 'round', 'pill'] as const;
export const SHADOWS = ['flat', 'soft', 'lift'] as const;
export const TITLE_SIZES = { min: 40, max: 96 } as const;
export const BASE_SIZES = { min: 14, max: 18 } as const;
export const TRACKING = { min: 0, max: 0.2 } as const;

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Farbe als #RRGGBB');
/** Name einer Google-Schrift oder Systemschrift; Muster verhindert, dass etwas anderes in die Font-URL gelangt. */
const fontName = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9 ]{1,59}$/, 'Schriftname');
const shortText = z.string().max(300);

/** Text in beiden Sprachen; leer heißt „nicht gesetzt“. Angezeigt wird die gewählte Sprache, sonst Englisch. */
export const i18nTextSchema = z.object({ en: shortText.default(''), de: shortText.default('') });

/** http(s), mailto, tel oder leer; nichts, was im href Skript ausführen könnte. */
const linkUrl = z
  .string()
  .max(500)
  .refine((u) => u === '' || /^(https?:\/\/|mailto:|tel:)/i.test(u), 'Adresse mit https://, mailto: oder tel:');

const brandingObject = z.object({
  /** Kennung der Vorlage, von der die Werte stammen; null bei eigener Gestaltung. */
  preset: z.string().nullable(),
  primary: hex,
  hero: hex,
  bg: hex,
  text: hex,
  link: hex,
  headingFont: fontName,
  bodyFont: fontName,
  headingWeight: z.enum(FONT_WEIGHTS),
  bodyWeight: z.enum(FONT_WEIGHTS),
  /** Größe des Produkttitels auf dem Desktop in px; mobil anteilig kleiner. */
  titleSize: z.number().int().min(TITLE_SIZES.min).max(TITLE_SIZES.max),
  /** Grundgröße des Fließtexts in px */
  baseSize: z.number().int().min(BASE_SIZES.min).max(BASE_SIZES.max),
  /** Laufweite der Eyebrows in em */
  eyebrowTracking: z.number().min(TRACKING.min).max(TRACKING.max),
  radius: z.enum(RADII),
  buttonShape: z.enum(BUTTON_SHAPES),
  shadow: z.enum(SHADOWS),
  /** Dateinamen in der Upload-Ablage oder null. */
  logo: z.string().nullable(),
  logoDark: z.string().nullable(),
  favicon: z.string().nullable(),
  /** eigenes Bannerbild; null zeigt das AXON-Keyvisual */
  banner: z.string().nullable(),
  showBanner: z.boolean(),
});

/** Ältere Fassungen hatten eine Schrift für alles (`font`) und weder Größen noch Banner. */
function migrateBranding(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object') return raw;
  const b = { ...(raw as Record<string, unknown>) };
  if (typeof b.font === 'string') {
    b.headingFont ??= b.font;
    b.bodyFont ??= b.font;
    delete b.font;
  }
  b.bodyWeight ??= '400';
  b.titleSize ??= 72;
  b.baseSize ??= 16;
  b.eyebrowTracking ??= 0.14;
  b.banner ??= null;
  b.showBanner ??= true;
  return b;
}

export const brandingSchema = z.preprocess(migrateBranding, brandingObject);

export const serverSchema = z.object({
  /** AAS-Repo-Basis-URL der Axon-Core-Instanz, z. B. https://rc.test.dti.neoception.dev/ */
  baseUrl: z.string(),
  /** ID-Domain, aus der Axon Core die Kennungen bildet; leer: eigene Adresse des Viewers. */
  idDomain: z.string(),
  /** Item-ID für den Verbindungstest im Backoffice. */
  testItemId: z.string(),
});

export const VIEW_KINDS = ['business', 'expert', 'dpp'] as const;
export const LOADING_MODES = ['eager', 'onDemand'] as const;
export const LAYOUTS = ['tiles', 'list'] as const;

/** Business: Teilmodelle als Raster (Kacheln) oder untereinander (Liste); der Besucher wechselt, wenn beides angeboten ist. */
const layoutsSchema = z
  .object({ tiles: z.boolean(), list: z.boolean(), default: z.enum(LAYOUTS) })
  .refine((v) => v.tiles || v.list, { message: 'Mindestens eine Darstellung muss eingeschaltet sein' })
  .refine((v) => v[v.default], { message: 'Die Standarddarstellung muss eingeschaltet sein' });

export const viewsSchema = z
  .object({
    business: z.boolean(),
    expert: z.boolean(),
    /** Digitaler Produktpass nach IDTA 02099-1 */
    dpp: z.boolean(),
    /** Ansicht unter /<ItemID>; die anderen bleiben über ihren eigenen Pfad erreichbar */
    default: z.enum(VIEW_KINDS),
    /** Business: alle Teilmodelle sofort laden oder erst beim Aufklappen (Kopfquellen immer sofort) */
    loading: z.enum(LOADING_MODES),
    layouts: layoutsSchema,
  })
  .refine((v) => v.business || v.expert || v.dpp, { message: 'Mindestens eine Ansicht muss eingeschaltet sein' })
  .refine((v) => v[v.default], { message: 'Die Standardansicht muss eingeschaltet sein' });

/** Gestaltung des Kopfs: Bühne (Bild auf ruhiger Fläche), Farbfläche (Hero-Farbe, Bildkarte ragt hinein), Kompakt */
export const HEADER_VARIANTS = ['stage', 'band', 'compact'] as const;

/** Gestaltungen der Spezialkacheln, die erste ist jeweils die Vorgabe. */
export const TILE_VARIANTS = {
  nameplate: ['card', 'sheet'],
  technical: ['keyfigures', 'table'],
  handover: ['grouped', 'library', 'featured'],
  carbon: ['bar', 'panel'],
} as const;

export const tileVariantsSchema = z.object({
  nameplate: z.enum(TILE_VARIANTS.nameplate),
  technical: z.enum(TILE_VARIANTS.technical),
  handover: z.enum(TILE_VARIANTS.handover),
  carbon: z.enum(TILE_VARIANTS.carbon),
});

export const developerSchema = z.object({
  /** Rahmen mit Aufrufen und Ladezuständen am rechten Rand des Viewers, für alle Besucher */
  enabled: z.boolean(),
});

/**
 * Zeilen ohne semanticId (im Backoffice gerade angelegt) und Wiederholungen fallen still weg,
 * damit der übrige Entwurf gespeichert wird; die erste Zuordnung einer semanticId gilt.
 */
function dropEmptyAndRepeated(v: unknown): unknown {
  if (!Array.isArray(v)) return v;
  const seen = new Set<string>();
  return v.filter((e) => {
    const id = e && typeof e === 'object' && typeof (e as { semanticId?: unknown }).semanticId === 'string' ? (e as { semanticId: string }).semanticId.trim() : null;
    if (id === null) return true; // Fehler meldet das Schema
    if (!id || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

/** Symbol je Teilmodell über seine semanticId; ohne Zuordnung gilt `default`. */
export const iconsSchema = z.object({
  default: z.enum(ICON_NAMES),
  bySemanticId: z.preprocess(dropEmptyAndRepeated, z.array(z.object({ semanticId: z.string().trim().min(1).max(500), icon: z.enum(ICON_NAMES) })).max(100)),
});

/** Fundstelle in der AAS: Teilmodell über semanticId, darin Property über semanticId oder idShort-Pfad. */
const aasRef = { submodel: z.string().max(500), property: z.string().max(500) };

/**
 * Herkunft eines Werts im Kopfbereich. `auto` ist die eingebaute Regel (Typenschild),
 * `none` blendet den Wert aus.
 */
export const slotSchema = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('auto') }),
  z.object({ mode: z.literal('none') }),
  z.object({ mode: z.literal('fixed'), text: i18nTextSchema }),
  z.object({ mode: z.literal('aas'), ...aasRef }),
]);

export const KPI_BUILTINS = ['documents', 'co2', 'protection', 'year'] as const;

export const kpiSchema = z.object({
  /** leer: Bezeichnung der eingebauten Kennzahl bzw. idShort der Property */
  label: i18nTextSchema,
  source: z.discriminatedUnion('type', [
    z.object({ type: z.enum(KPI_BUILTINS) }),
    z.object({ type: z.literal('aas'), ...aasRef }),
  ]),
});

export const headerSchema = z.object({
  variant: z.enum(HEADER_VARIANTS),
  /** erste Zeile über dem Titel, zwei Werte mit „ · “ verbunden (Vorgabe: Hersteller, Produktfamilie) */
  line1: slotSchema,
  line2: slotSchema,
  title: slotSchema,
  serial: slotSchema,
  /** Bezeichnung über der Seriennummer; leer heißt „Seriennummer“ */
  serialLabel: i18nTextSchema,
  kpis: z.array(kpiSchema).max(4),
});

/** Überschrift über den Teilmodellen in Business; leer heißt Standardtext („Ihr Produkt im Detail“, „Produktinformationen“). */
export const sectionHeadSchema = z.object({ eyebrow: i18nTextSchema, title: i18nTextSchema });

export function defaultSectionHead(): z.infer<typeof sectionHeadSchema> {
  return { eyebrow: { en: '', de: '' }, title: { en: '', de: '' } };
}

/** Standardtext der Hinweisleiste, solange im Backoffice keiner eingetragen ist; gilt im Viewer und auf der Swagger-Seite. */
export const POC_BANNER_DEFAULT_TEXT = {
  de: 'Proof of Concept: nur für den internen Gebrauch',
  en: 'Proof of concept: for internal use only',
} as const;

/** Hinweisleiste ganz oben auf jeder Seite; leerer Text heißt Standardtext (POC_BANNER_DEFAULT_TEXT). */
export const pocBannerSchema = z.object({ enabled: z.boolean(), text: i18nTextSchema });

export function defaultPocBanner(): z.infer<typeof pocBannerSchema> {
  return { enabled: true, text: { en: '', de: '' } };
}

/** Welche semanticIds eine Spezialkachel auslösen. */
export const tilesSchema = z.object({
  nameplate: z.array(z.string().min(1).max(500)).max(20),
  handover: z.array(z.string().min(1).max(500)).max(20),
  technical: z.array(z.string().min(1).max(500)).max(20),
  carbon: z.array(z.string().min(1).max(500)).max(20),
});

/**
 * Link der Fußzeile: eine gemeinsame Adresse (`url`) oder, mit `urls`, eine je Sprache.
 * `urls: null` heißt gleiche Adresse für Deutsch und Englisch; ältere Konfigurationen haben das Feld nicht.
 */
export const footerLinkSchema = z.object({
  label: i18nTextSchema,
  url: linkUrl,
  urls: z.object({ en: linkUrl.default(''), de: linkUrl.default('') }).nullable().default(null),
});

/** Plattformen für die Fußzeile; Namen und Symbole stehen in `web/src/domain/socialNetworks.ts` */
export const SOCIAL_NETWORKS = [
  'linkedin', 'xing', 'youtube', 'instagram', 'facebook', 'x', 'tiktok', 'threads', 'bluesky', 'mastodon', 'whatsapp', 'telegram', 'wechat',
  'pinterest', 'reddit', 'discord', 'twitch', 'vimeo', 'snapchat', 'github', 'gitlab', 'spotify', 'soundcloud', 'medium', 'kununu', 'podcast', 'rss',
] as const;
export const MAX_SOCIAL = 12;
/** Ein Eintrag je Plattform, eine Adresse für alle Sprachen, Reihenfolge wie gepflegt */
export const socialLinkSchema = z.object({ network: z.enum(SOCIAL_NETWORKS), url: linkUrl.refine((u) => u !== '', 'Adresse fehlt') });

export const footerSchema = z.object({
  enabled: z.boolean(),
  /** Hintergrund; null nimmt die Hero-Farbe */
  background: hex.nullable(),
  company: z.object({
    name: shortText,
    /** Adresse, eine Zeile je Zeilenumbruch */
    address: z.string().max(500),
    phone: shortText,
    email: shortText,
  }),
  columns: z.array(z.object({ title: i18nTextSchema, links: z.array(footerLinkSchema).max(8) })).max(4),
  legal: z.array(footerLinkSchema).max(6),
  social: z
    .array(socialLinkSchema)
    .max(MAX_SOCIAL)
    .refine((list) => new Set(list.map((s) => s.network)).size === list.length, 'Jede Plattform nur einmal'),
  copyright: i18nTextSchema,
  poweredBy: z.boolean(),
});

/**
 * semanticIds der IDTA-Teilmodelle, geprüft gegen admin-shell-io/submodel-templates am 15.12.2026.
 * Neueste Fassung jeweils zuerst.
 */
export const KNOWN_TILE_SEMANTICS = {
  nameplate: [
    { id: 'https://admin-shell.io/idta/cds/nameplate/4', label: 'Digital Nameplate 4.0' },
    { id: 'https://admin-shell.io/idta/nameplate/3/0/Nameplate', label: 'Digital Nameplate 3.0' },
    { id: 'https://admin-shell.io/zvei/nameplate/2/0/Nameplate', label: 'Digital Nameplate 2.0' },
  ],
  handover: [
    { id: '0173-1#01-AHF578#003', label: 'Handover Documentation 2.0' },
    { id: '0173-1#01-AHF578#001', label: 'Handover Documentation 1.2' },
  ],
  technical: [
    { id: '0173-1#01-AHX837#002', label: 'Technical Data 2.0' },
    { id: 'https://admin-shell.io/ZVEI/TechnicalData/Submodel/1/2', label: 'Technical Data 1.2' },
  ],
  carbon: [
    { id: 'https://admin-shell.io/idta/CarbonFootprint/CarbonFootprint/1/0', label: 'Carbon Footprint 1.0' },
    { id: 'https://admin-shell.io/idta/CarbonFootprint/CarbonFootprint/0/9', label: 'Carbon Footprint 0.9' },
  ],
} as const;

export type TileKind = keyof typeof KNOWN_TILE_SEMANTICS;

export function defaultTiles(): z.infer<typeof tilesSchema> {
  return {
    nameplate: KNOWN_TILE_SEMANTICS.nameplate.map((s) => s.id),
    handover: KNOWN_TILE_SEMANTICS.handover.map((s) => s.id),
    technical: KNOWN_TILE_SEMANTICS.technical.map((s) => s.id),
    carbon: KNOWN_TILE_SEMANTICS.carbon.map((s) => s.id),
  };
}

export function defaultHeader(): z.infer<typeof headerSchema> {
  const empty = { en: '', de: '' };
  return {
    variant: 'stage',
    line1: { mode: 'auto' },
    line2: { mode: 'auto' },
    title: { mode: 'auto' },
    serial: { mode: 'auto' },
    serialLabel: { ...empty },
    kpis: KPI_BUILTINS.map((type) => ({ label: { ...empty }, source: { type } })),
  };
}

export function defaultTileVariants(): z.infer<typeof tileVariantsSchema> {
  return { nameplate: TILE_VARIANTS.nameplate[0], technical: TILE_VARIANTS.technical[0], handover: TILE_VARIANTS.handover[0], carbon: TILE_VARIANTS.carbon[0] };
}

/** semanticId der Herstellermitteilungen (VDMA 24903, ProductChangeNotifications) */
export const PCN_SEMANTIC_ID = '0173-1#01-AHE582#003';

/** Vorgabe-Symbole: je Spezialkachel alle bekannten Fassungen, dazu die Herstellermitteilungen. */
export function defaultIcons(): z.infer<typeof iconsSchema> {
  const byKind: Record<TileKind, z.infer<typeof iconsSchema>['default']> = { nameplate: 'id-card', technical: 'tune', handover: 'documents', carbon: 'leaf' };
  const bySemanticId: z.infer<typeof iconsSchema>['bySemanticId'] = (Object.keys(KNOWN_TILE_SEMANTICS) as TileKind[]).flatMap((k) =>
    KNOWN_TILE_SEMANTICS[k].map((s) => ({ semanticId: s.id as string, icon: byKind[k] })),
  );
  bySemanticId.push({ semanticId: PCN_SEMANTIC_ID, icon: 'bell-alert' });
  return { default: 'cube', bySemanticId };
}

export function defaultFooter(poweredBy = true): z.infer<typeof footerSchema> {
  return {
    enabled: false,
    background: null,
    company: { name: '', address: '', phone: '', email: '' },
    columns: [],
    legal: [],
    social: [],
    copyright: { en: '', de: '' },
    poweredBy,
  };
}

/** semanticId des Teilmodells „Digital Product Passport, Part 1: Metadata“ (IDTA 02099-1, Mai 2026) */
export const DPP_SEMANTIC_ID = 'https://admin-shell.io/idta/cds/dppMetadata/1';
/**
 * Woher die Metadaten des Passes kommen: aus dem Teilmodell des Assets, aus dem Teilmodell und ohne es
 * aus dem Backoffice, oder für alle Assets aus dem Backoffice
 */
export const DPP_SOURCES = ['submodel', 'auto', 'backoffice'] as const;

/** Vorschläge für die Inhalte des Passes (contentSpecificationIds): die bekannten Teilmodelle. */
export const KNOWN_DPP_CONTENT: readonly { id: string; label: string }[] = [
  ...(Object.keys(KNOWN_TILE_SEMANTICS) as TileKind[]).flatMap((k) => KNOWN_TILE_SEMANTICS[k] as readonly { id: string; label: string }[]),
  { id: PCN_SEMANTIC_ID, label: 'Product Change Notifications' },
];

/** Höchstzahl der Zuordnungen von Sprachkennungen */
export const MAX_LANGUAGE_TAGS = 50;
/** Sprachkennung, wie die AAS sie trägt: de, en, auch de-DE */
export const LANGUAGE_TAG_FROM = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/;
/** Kennung im Pass: Sprache plus Land, etwa de-DE (EN 18223, 4.1.2.8) */
export const LANGUAGE_TAG_TO = /^[A-Za-z]{2,3}-[A-Za-z]{2}$/;

/** Zuordnung einer Sprachkennung der AAS auf die des Passes; das Land steht nicht in der AAS. */
export const languageTagSchema = z.object({
  from: z.string().trim().regex(LANGUAGE_TAG_FROM, 'Sprachkennung wie de'),
  to: z.string().trim().regex(LANGUAGE_TAG_TO, 'Kennung als Sprache-Land wie de-DE'),
});

export const dppSchema = z.object({
  source: z.enum(DPP_SOURCES),
  /** semanticId, an der der Viewer das Teilmodell DppMetadata erkennt */
  metadataSemanticId: z.string().trim().min(1, 'semanticId fehlt').max(500),
  /** dppSchemaVersion; EN 18223 legt noch kein Schema fest, Vorgabe ist das Beispiel der Norm */
  schemaVersion: shortText,
  /** dppStatus; die Norm nennt nur das Beispiel „Active“ */
  status: shortText,
  /** lastUpdate als Datum (JJJJ-MM-TT) für alle Assets oder leer */
  lastUpdate: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/, 'Datum als JJJJ-MM-TT'),
  economicOperatorId: shortText,
  facilityId: shortText,
  contentSpecificationIds: z.preprocess(
    (v) => (Array.isArray(v) ? [...new Set(v.map((s) => (typeof s === 'string' ? s.trim() : s)).filter((s) => s !== ''))] : v),
    z.array(z.string().min(1).max(500)).max(50),
  ),
  /** Sprachkennungen im Pass der API, etwa de → de-DE; leer: wie in der AAS */
  languageTags: z
    .array(languageTagSchema)
    .max(MAX_LANGUAGE_TAGS)
    .refine((list) => new Set(list.map((l) => l.from.toLowerCase())).size === list.length, { message: 'Sprachkennung doppelt' }),
});

export function defaultDpp(): z.infer<typeof dppSchema> {
  return {
    source: 'backoffice',
    metadataSemanticId: DPP_SEMANTIC_ID,
    schemaVersion: 'ENXXX:v1.0',
    status: 'Active',
    lastUpdate: '',
    economicOperatorId: '',
    facilityId: '',
    contentSpecificationIds: (Object.keys(KNOWN_TILE_SEMANTICS) as TileKind[]).flatMap((k) => KNOWN_TILE_SEMANTICS[k].map((s) => s.id as string)),
    languageTags: [],
  };
}

/** Ältere Fassungen hatten „Powered by“ unter den Ansichten und weder Kopf, Kacheln noch Fußzeile. */
function migrateConfig(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object') return raw;
  const c = { ...(raw as Record<string, unknown>) };
  const views = c.views && typeof c.views === 'object' ? { ...(c.views as Record<string, unknown>) } : undefined;
  const poweredBy = typeof views?.poweredBy === 'boolean' ? views.poweredBy : true;
  if (views) {
    delete views.poweredBy;
    // bis 17.12.2026 hieß die Business-Ansicht „standard“
    if (typeof views.standard === 'boolean') {
      views.business ??= views.standard;
      delete views.standard;
    }
    views.default ??= views.business === false ? 'expert' : 'business';
    views.loading ??= 'eager';
    views.layouts ??= { tiles: true, list: true, default: 'list' };
    views.dpp ??= false;
    c.views = views;
  }
  if (c.server && typeof c.server === 'object') {
    const server = { ...(c.server as Record<string, unknown>) };
    if (typeof server.idDomain !== 'string') server.idDomain = typeof server.aasIdTemplate === 'string' ? idDomainFromTemplate(server.aasIdTemplate) : '';
    delete server.aasIdTemplate;
    c.server = server;
  }
  c.header ??= defaultHeader();
  if (c.header && typeof c.header === 'object' && !('variant' in c.header)) c.header = { ...(c.header as object), variant: 'stage' };
  c.tiles ??= defaultTiles();
  c.footer ??= defaultFooter(poweredBy);
  // bis 20.12.2026 war Social Media ein Objekt mit sechs festen Feldern; ausgefüllte werden zu Listeneinträgen
  if (c.footer && typeof c.footer === 'object') {
    const old = (c.footer as Record<string, unknown>).social;
    if (old && typeof old === 'object' && !Array.isArray(old)) {
      const social = Object.entries(old as Record<string, unknown>)
        .filter(([, url]) => typeof url === 'string' && url !== '')
        .map(([network, url]) => ({ network, url }));
      c.footer = { ...(c.footer as object), social };
    }
  }
  c.tileVariants ??= defaultTileVariants();
  c.developer ??= { enabled: false };
  c.icons ??= defaultIcons();
  c.sectionHead ??= defaultSectionHead();
  c.dpp ??= defaultDpp();
  // bis 18.12.2026 war die semanticId des DppMetadata fest
  if (c.dpp && typeof c.dpp === 'object' && !('metadataSemanticId' in c.dpp)) c.dpp = { ...(c.dpp as object), metadataSemanticId: DPP_SEMANTIC_ID };
  // bis 20.12.2026 gab es keine Zuordnung der Sprachkennungen
  if (c.dpp && typeof c.dpp === 'object' && !('languageTags' in c.dpp)) c.dpp = { ...(c.dpp as object), languageTags: [] };
  c.pocBanner ??= defaultPocBanner();
  return c;
}

export const viewerConfigSchema = z.preprocess(
  migrateConfig,
  z.object({
    server: serverSchema,
    branding: brandingSchema,
    views: viewsSchema,
    header: headerSchema,
    tiles: tilesSchema,
    footer: footerSchema,
    tileVariants: tileVariantsSchema,
    developer: developerSchema,
    icons: iconsSchema,
    sectionHead: sectionHeadSchema,
    dpp: dppSchema,
    pocBanner: pocBannerSchema,
  }),
);

/** Werte einer Vorlage: alles Gestalterische, keine Dateien. */
export const presetValuesSchema = brandingObject.omit({ preset: true, logo: true, logoDark: true, favicon: true, banner: true, showBanner: true });

export const customPresetSchema = z.object({
  id: z.string().regex(/^c-[a-z0-9]{6,32}$/),
  name: z.string().trim().min(1).max(40),
  values: presetValuesSchema,
});

/** Was das Backoffice beim Speichern einer Vorlage schickt. */
export const presetInputSchema = customPresetSchema.omit({ id: true });

export type Branding = z.infer<typeof brandingObject>;
export type ServerSettings = z.infer<typeof serverSchema>;
export type ViewSettings = z.infer<typeof viewsSchema>;
export type ViewKind = (typeof VIEW_KINDS)[number];
export type LoadingMode = (typeof LOADING_MODES)[number];
export type I18nText = z.infer<typeof i18nTextSchema>;
export type Slot = z.infer<typeof slotSchema>;
export type KpiDef = z.infer<typeof kpiSchema>;
export type HeaderSettings = z.infer<typeof headerSchema>;
export type TileSettings = z.infer<typeof tilesSchema>;
export type FooterSettings = z.infer<typeof footerSchema>;
export type FooterLink = z.infer<typeof footerLinkSchema>;
export type SocialNetwork = (typeof SOCIAL_NETWORKS)[number];
export type SocialLink = z.infer<typeof socialLinkSchema>;
export type ViewerConfig = z.infer<typeof viewerConfigSchema>;
export type PresetValues = z.infer<typeof presetValuesSchema>;
export type CustomPreset = z.infer<typeof customPresetSchema>;
export type HeaderVariant = (typeof HEADER_VARIANTS)[number];
export type TileVariants = z.infer<typeof tileVariantsSchema>;
export type SectionHead = z.infer<typeof sectionHeadSchema>;
export type PocBanner = z.infer<typeof pocBannerSchema>;
export type IconSettings = z.infer<typeof iconsSchema>;
export type DppSettings = z.infer<typeof dppSchema>;
export type LanguageTag = z.infer<typeof languageTagSchema>;
export type DppSource = (typeof DPP_SOURCES)[number];
export type LayoutKind = (typeof LAYOUTS)[number];
export type FontWeight = (typeof FONT_WEIGHTS)[number];

/** Was der Dienst speichert und dem Backoffice zeigt. */
export interface ConfigDocument {
  draft: ViewerConfig;
  published: ViewerConfig | null;
  updatedAt: string | null;
  publishedAt: string | null;
  /** eigene Vorlagen; nicht Teil von Entwurf oder Veröffentlichung */
  presets: CustomPreset[];
}

/** Text in der gewählten Sprache, sonst Englisch, sonst Deutsch. */
export function textIn(t: I18nText | undefined, locale: string): string {
  if (!t) return '';
  const lang = locale.slice(0, 2).toLowerCase() === 'de' ? 'de' : 'en';
  return (t[lang] || t.en || t.de || '').trim();
}

/** Adresse eines Fußzeilen-Links in der Sprache: je Sprache gewählt, dann Englisch, dann Deutsch; sonst die gemeinsame. */
export function linkUrlIn(link: FooterLink, locale: string): string {
  if (!link.urls) return link.url.trim();
  const lang = locale.slice(0, 2).toLowerCase() === 'de' ? 'de' : 'en';
  return (link.urls[lang] || link.urls.en || link.urls.de || '').trim();
}
