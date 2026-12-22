import { defaultHeader, defaultTiles, type HeaderSettings, type TileKind, type TileSettings } from '@axon-viewer/shared';
import type { AssetAdministrationShell, Submodel, SubmodelElement } from './aasTypes';
import {
  childPath,
  childrenOf,
  countryName,
  displayValue,
  fileUrl,
  findChild,
  findDeep,
  findSubmodel,
  formatDate,
  formatNumber,
  isAbsoluteUrl,
  isContainer,
  labelOf,
  matches,
  pickLang,
  semanticIdOf,
  unitOf,
  type SemanticMatcher,
} from './aasHelpers';
import { buildDataTree, readableValue, type DataNode } from './dataTree';
import type { SlotKey } from './submodelHint';
import { resolveKpis, resolveSlot, type ResolvedKpi } from './headerModel';

export interface Field {
  /** Schlüssel für die Übersetzung, oder fertiger Text bei freien Daten */
  key: string;
  label?: string;
  value: string;
  /** ECLASS-Kennung (IRDI) des Merkmals, falls die AAS sie trägt */
  eclass?: string;
}

/** Eckwert der Technischen Daten; Bereich nur bei Zahlen mit Unter- und Obergrenze */
export interface Highlight {
  key: 'protection' | 'sil' | 'temperature' | 'voltage';
  label: string;
  value: string;
  range?: { min: number; max: number; unit?: string };
}

export interface Marking {
  name: string;
  image?: string;
  certificate?: string;
  validUntil?: string;
}

export interface DocumentItem {
  /** fehlt, wenn die Instanz keinen Titel liefert */
  title?: string;
  subtitle?: string;
  kind: string;
  /** Sprachen groß, mit „ · “ verbunden */
  languages: string;
  href: string | null;
  preview?: string;
  version?: string;
  date?: string;
  /** VDI-2770-Klasse, z. B. 02-01 */
  classId?: string;
  className?: string;
  /** Sprachfassungen mit eigener Datei (weitere Dokumentversionen); nur, wenn es mehr als eine gibt */
  files?: { language: string; href: string }[];
}

export interface CarbonPart {
  kind: 'pcf' | 'tcf';
  /** Lebenszyklusphasen, wie die AAS sie nennt (A1-A3, B, …) */
  phases: string[];
  value: number;
  label: string;
}

interface WithTree {
  submodelId: string;
  /** alle Elemente des Teilmodells für „Alle Daten anzeigen“ */
  tree: DataNode[];
}

export interface StandardModel {
  hero: {
    /** erste und zweite Angabe über dem Titel (Vorgabe: Hersteller, Produktfamilie) */
    manufacturer?: string;
    family?: string;
    /** fehlt nur, solange eine Kopfquelle noch lädt */
    designation?: string;
    /** leer, wenn das Backoffice die Seriennummer ausblendet */
    serial?: string;
    /** globalAssetId der Schale: Inhalt des QR-Codes (ID-Link nach IEC 61406), Text darunter und Kopierwert */
    assetId?: string;
    /** Instance oder Type, steuert die Ecke des ID-Link-Rahmens */
    assetKind?: string;
    thumbnailUrl?: string;
    /** eine Kopfquelle lädt noch: fehlende Werte als Platzhalter zeigen, nicht ersetzen */
    pending?: boolean;
  };
  kpis: ResolvedKpi[];
  nameplate?: WithTree & { logo?: string; fields: Field[]; address?: string; markings: Marking[] };
  technical?: WithTree & {
    items: Field[];
    total: number;
    classifications: { system: string; classId: string; name?: string }[];
    groups: { title: string; items: Field[] }[];
    images: string[];
    /** bis zu vier Eckwerte in fester Reihenfolge: Schutzart, SIL, Temperatur, Versorgung */
    highlights: Highlight[];
  };
  documents?: WithTree & { items: DocumentItem[]; total: number };
  carbon?: WithTree & {
    total: string;
    parts: CarbonPart[];
    methods: string[];
    /** Bezugsgröße, z. B. „1 piece“ */
    reference?: string;
    published?: string;
    expires?: string;
  };
  others: (WithTree & { idShort: string; title: string })[];
}

export interface BuildContext {
  baseUrl: string;
  locale: string;
  itemId: string;
  today?: string;
  thumbnailUrl?: string;
  /** Kopfbereich aus dem Backoffice; ohne Angabe die eingebaute Regel */
  header?: HeaderSettings;
  /** semanticIds der Spezialkacheln; ohne Angabe alle bekannten IDTA-Fassungen */
  tiles?: TileSettings;
  /** Kopfquellen laden noch: keine Ersatzwerte (idShort, Item-ID) einsetzen */
  headerPending?: boolean;
  /** Plätze mit AAS-Fundstelle, deren Teilmodell noch lädt (waitingSlots) */
  waitingSlots?: ReadonlySet<SlotKey>;
}

const norm = (s: string) => s.trim().toLowerCase().replace(/\/+$/, '');

/** Ob ein Teilmodell eine der eingestellten semanticIds trägt. */
export function isTileSubmodel(sm: Submodel, ids: readonly string[]): boolean {
  const sem = norm(semanticIdOf(sm));
  return !!sem && ids.some((id) => norm(id) === sem);
}

/** idShort genau oder mit Zählsuffix der Vorlagen (Document01, Language__00__). */
function byName(list: SubmodelElement[] | undefined, ...names: string[]): SubmodelElement | undefined {
  const res = names.map((n) => new RegExp(`^${n}(\\d+|__\\d+__)?$`, 'i'));
  return list?.find((e) => !!e.idShort && res.some((r) => r.test(e.idShort!)));
}

function allByName(list: SubmodelElement[] | undefined, ...names: string[]): SubmodelElement[] {
  const res = names.map((n) => new RegExp(`^${n}(\\d+|__\\d+__)?$`, 'i'));
  return (list ?? []).filter((e) => !!e.idShort && res.some((r) => r.test(e.idShort!)));
}

function text(list: SubmodelElement[] | undefined, locale: string, ...names: string[]): string | undefined {
  for (const n of names) {
    const v = displayValue(byName(list, n), locale);
    if (v) return v;
  }
  return undefined;
}

/** Kinder einer Liste, oder die gleichnamigen Geschwister bei Vorlagen ohne Liste. */
function entries(list: SubmodelElement[] | undefined, listNames: string[], itemNames: string[]): { el: SubmodelElement; path: string }[] {
  const container = byName(list, ...listNames);
  if (container?.modelType === 'SubmodelElementList' || (container && isContainer(container) && listNames.includes(container.idShort ?? ''))) {
    return childrenOf(container).map((el, i) => ({ el, path: childPath(container.idShort ?? '', container, el, i) }));
  }
  return allByName(list, ...itemNames).map((el) => ({ el, path: el.idShort ?? '' }));
}

/* Typenschild 2.0, 3.0 und 4.0: gleiche Bedeutung, teils neue idShorts */
const NP = {
  manufacturer: ['ManufacturerName'],
  designation: ['ManufacturerProductDesignation', 'ModelNameOfProduct', 'TypeNameOfProduct'],
  family: ['ManufacturerProductFamily', 'FamilyNameOfProduct', 'ManufacturerProductRoot'],
  serial: ['SerialNumber'],
  year: ['YearOfConstruction'],
  date: ['DateOfManufacture'],
};

const NAMEPLATE_FIELDS: { key: string; ids: string[]; kind?: 'date' | 'country' }[] = [
  { key: 'manufacturer', ids: NP.manufacturer },
  { key: 'productRoot', ids: ['ManufacturerProductRoot', 'TypeNameOfProduct'] },
  { key: 'family', ids: ['ManufacturerProductFamily', 'FamilyNameOfProduct'] },
  { key: 'productType', ids: ['ManufacturerProductType', 'CodeOfProduct'] },
  { key: 'model', ids: ['ModelNameOfProduct'] },
  { key: 'articleNumber', ids: ['ProductArticleNumberOfManufacturer', 'ArticleNumber', 'ManufacturerArticleNumber'] },
  { key: 'orderCode', ids: ['OrderCodeOfManufacturer', 'OrderCodeOfProduct'] },
  { key: 'serial', ids: NP.serial },
  { key: 'batch', ids: ['ProductBatchOrLotId', 'BatchNumber'] },
  { key: 'hardware', ids: ['HardwareVersion'] },
  { key: 'firmware', ids: ['FirmwareVersion'] },
  { key: 'software', ids: ['SoftwareVersion'] },
  { key: 'dateOfManufacture', ids: NP.date, kind: 'date' },
  { key: 'yearOfConstruction', ids: NP.year },
  { key: 'origin', ids: ['CountryOfOrigin'], kind: 'country' },
  { key: 'facility', ids: ['UniqueFacilityIdentifier', 'FacilityId'] },
];

function first(list: SubmodelElement[] | undefined, ids: string[], locale: string): string | undefined {
  for (const id of ids) {
    const v = displayValue(findChild(list, { idShort: [id] }), locale);
    if (v) return v;
  }
  return undefined;
}

/** Alle einfachen Werte eines Teilbaums, in Lesereihenfolge. */
export function leafValues(
  list: SubmodelElement[] | undefined,
  locale: string,
  skip: (el: SubmodelElement) => boolean = () => false,
): { el: SubmodelElement; value: string }[] {
  const out: { el: SubmodelElement; value: string }[] = [];
  const walk = (els: SubmodelElement[]) => {
    for (const el of els) {
      if (skip(el)) continue;
      if (isContainer(el)) walk(childrenOf(el));
      else if (el.modelType !== 'File' && el.modelType !== 'Blob') {
        const v = readableValue(el, locale);
        if (v !== undefined) out.push({ el, value: v });
      }
    }
  };
  walk(list ?? []);
  return out;
}

function addressOf(el: SubmodelElement | undefined, locale: string): string | undefined {
  if (!el) return undefined;
  const kids = childrenOf(el);
  const v = (...n: string[]) => text(kids, locale, ...n);
  const street = [v('Street', 'StreetName'), v('StreetNo', 'HouseNumber')].filter(Boolean).join(' ');
  const city = [v('Zipcode', 'PostalCode', 'ZipCode'), v('CityTown', 'CityName')].filter(Boolean).join(' ');
  const country = v('NationalCode', 'CountryCode', 'Country');
  const parts = [street, city, country ? countryName(country, locale) : undefined].filter(Boolean);
  return parts.length ? parts.join(', ') : undefined;
}

function buildNameplate(sm: Submodel, ctx: BuildContext): NonNullable<StandardModel['nameplate']> {
  const els = sm.submodelElements;
  const fields: Field[] = [];
  for (const f of NAMEPLATE_FIELDS) {
    const v = first(els, f.ids, ctx.locale);
    if (!v) continue;
    const value = f.kind === 'date' ? formatDate(v, ctx.locale) : f.kind === 'country' ? countryName(v, ctx.locale) : v;
    fields.push({ key: f.key, value });
  }
  const logoEl = byName(els, 'CompanyLogo');
  const logoValue = typeof logoEl?.value === 'string' && logoEl.value ? logoEl.value : undefined;
  const markings: Marking[] = [];
  for (const { el, path } of entries(els, ['Markings'], ['Marking'])) {
    const kids = childrenOf(el);
    const name = text(kids, ctx.locale, 'MarkingName', 'TypeOfConformityRegulation');
    const fileEl = byName(kids, 'MarkingFile');
    const file = typeof fileEl?.value === 'string' && fileEl.value ? fileEl.value : undefined;
    const isImage = !!file && (/^image\//.test(fileEl?.contentType ?? '') || /\.(png|jpe?g|svg|gif|webp)(\?|$)/i.test(file));
    const until = text(kids, ctx.locale, 'ExpiryDate', 'EndOfValidity');
    const m: Marking = {
      name: name && !isAbsoluteUrl(name) ? name : '',
      certificate: text(kids, ctx.locale, 'DesignationOfCertificateOrApproval', 'IdentifierOfCertificate'),
      validUntil: until ? formatDate(until, ctx.locale) : undefined,
    };
    if (isImage) m.image = fileUrl(ctx.baseUrl, sm.id, `${path}.${fileEl!.idShort}`, file!);
    if (m.name || m.image) markings.push(m);
  }
  return {
    submodelId: sm.id,
    tree: buildDataTree(sm, ctx),
    logo: logoValue ? fileUrl(ctx.baseUrl, sm.id, logoEl!.idShort ?? 'CompanyLogo', logoValue) : undefined,
    fields,
    address: addressOf(byName(els, 'AddressInformation', 'ContactInformation'), ctx.locale),
    markings,
  };
}

const PROTECTION: SemanticMatcher = { semantic: ['BAG975', 'AAP537'], idShort: ['DegreeOfProtection', 'ProtectionClass'] };
const TECH_META = ['GeneralInformation', 'FurtherInformation', 'ProductClassifications', 'SpecificDescriptions'];

function buildTechnical(sm: Submodel, ctx: BuildContext): { model: NonNullable<StandardModel['technical']>; protection?: string } {
  const els = sm.submodelElements ?? [];
  const seen = new Set<string>();
  let protection: string | undefined;
  const groups: { title: string; items: Field[] }[] = [];
  const items: Field[] = [];

  // Eigenschaftsbereiche (2.0: Liste TechnicalPropertyAreas, 1.2: Kollektion TechnicalProperties)
  const areas = els.filter((e) => isContainer(e) && !TECH_META.some((n) => new RegExp(`^${n}`, 'i').test(e.idShort ?? '')));
  const found: Partial<Record<Highlight['key'], Highlight>> = {};
  const temp: { min?: number; max?: number; unit?: string; minText?: string; maxText?: string } = {};
  const add = (group: { title: string; items: Field[] }, el: SubmodelElement, value: string) => {
    const label = labelOf(el, ctx.locale);
    if (seen.has(label.toLowerCase())) return;
    seen.add(label.toLowerCase());
    const probe = `${label} ${el.idShort ?? ''}`;
    if (!protection && (matches(el, PROTECTION) || /degree.?of.?protection|schutzart/i.test(label))) protection = value;
    if (protection === value && !found.protection) found.protection = { key: 'protection', label, value };
    if (!found.sil && /\bSIL\b|safety.?integrity|sicherheitsintegrit/i.test(probe)) found.sil = { key: 'sil', label, value };
    if (!found.voltage && /supply.?voltage|versorgungsspannung|rated.?voltage|bemessungsspannung|operating.?voltage|betriebsspannung/i.test(probe)) found.voltage = { key: 'voltage', label, value };
    if (/temperat/i.test(probe)) {
      if (el.modelType === 'Range' && !found.temperature) {
        const min = Number(el.min);
        const max = Number(el.max);
        found.temperature = { key: 'temperature', label, value, range: Number.isFinite(min) && Number.isFinite(max) && el.min != null && el.max != null ? { min, max, unit: unitOf(el) } : undefined };
      } else if (el.modelType === 'Property') {
        const n = Number(displayValue(el, ctx.locale));
        if (Number.isFinite(n) && /\bmin|minimum|untere|lower/i.test(probe) && temp.min === undefined) Object.assign(temp, { min: n, minText: value, unit: temp.unit ?? unitOf(el) });
        else if (Number.isFinite(n) && /\bmax|maximum|obere|upper/i.test(probe) && temp.max === undefined) Object.assign(temp, { max: n, maxText: value, unit: temp.unit ?? unitOf(el) });
      }
    }
    const sem = semanticIdOf(el);
    const f: Field = { key: el.idShort ?? label, label, value };
    if (/^0173-1#02-/.test(sem)) f.eclass = sem;
    group.items.push(f);
    items.push(f);
  };
  const walkGroup = (title: string, list: SubmodelElement[]) => {
    const g = { title, items: [] as Field[] };
    groups.push(g);
    for (const el of list) {
      if (el.modelType === 'MultiLanguageProperty' && /TextStatement/i.test(el.idShort ?? '')) continue;
      if (isContainer(el)) {
        const inner = el.modelType === 'SubmodelElementList' ? childrenOf(el).every(isContainer) : false;
        if (inner) childrenOf(el).forEach((c, i) => walkGroup(c.idShort ? labelOf(c, ctx.locale) : `${labelOf(el, ctx.locale)} ${i + 1}`, childrenOf(c)));
        else walkGroup(labelOf(el, ctx.locale), childrenOf(el));
      } else if (el.modelType !== 'File' && el.modelType !== 'Blob') {
        const v = readableValue(el, ctx.locale);
        if (v !== undefined) add(g, el, v);
      }
    }
  };
  for (const area of areas) {
    if (area.modelType === 'SubmodelElementList') childrenOf(area).forEach((c, i) => walkGroup(childrenOf(area).length > 1 ? `${labelOf(area, ctx.locale)} ${i + 1}` : labelOf(area, ctx.locale), childrenOf(c)));
    else walkGroup(labelOf(area, ctx.locale), childrenOf(area));
  }

  const classifications: NonNullable<StandardModel['technical']>['classifications'] = [];
  for (const { el } of entries(els, ['ProductClassifications'], ['ProductClassificationItem'])) {
    const kids = childrenOf(el);
    const system = text(kids, ctx.locale, 'ProductClassificationSystem', 'ClassificationSystem');
    const version = text(kids, ctx.locale, 'ClassificationSystemVersion');
    const classId = text(kids, ctx.locale, 'ProductClassId');
    if (system && classId) classifications.push({ system: version ? `${system} ${version}` : system, classId, name: text(kids, ctx.locale, 'ProductClassName') });
  }
  // fehlt die Klassifikationsliste, stehen die Einträge in 1.2 direkt unter ProductClassifications
  const pc = byName(els, 'ProductClassifications');
  if (!classifications.length && pc?.modelType === 'SubmodelElementCollection') {
    for (const item of childrenOf(pc)) {
      const kids = childrenOf(item);
      const system = text(kids, ctx.locale, 'ProductClassificationSystem');
      const classId = text(kids, ctx.locale, 'ProductClassId');
      if (system && classId) classifications.push({ system, classId });
    }
  }

  const general = byName(els, 'GeneralInformation');
  const images: string[] = [];
  const collectImages = (list: SubmodelElement[], path: string, parent: SubmodelElement | null) => {
    list.forEach((el, i) => {
      const p = childPath(path, parent, el, i);
      if (el.modelType === 'File' && /^(ProductImage|ImageFile)/i.test(el.idShort ?? '') && typeof el.value === 'string' && el.value) images.push(fileUrl(ctx.baseUrl, sm.id, p, el.value));
      else if (isContainer(el)) collectImages(childrenOf(el), p, el);
    });
  };
  if (general) collectImages(childrenOf(general), general.idShort ?? '', general);

  if (!found.temperature && temp.min !== undefined && temp.max !== undefined) {
    const u = temp.unit ? ` ${temp.unit}` : '';
    found.temperature = {
      key: 'temperature',
      label: ctx.locale.startsWith('de') ? 'Umgebungstemperatur' : 'Ambient temperature',
      value: `${formatNumber(String(temp.min), ctx.locale)} … ${formatNumber(String(temp.max), ctx.locale)}${u}`,
      range: { min: temp.min, max: temp.max, unit: temp.unit },
    };
  }
  const highlights = (['protection', 'sil', 'temperature', 'voltage'] as const).map((k) => found[k]).filter((h): h is Highlight => !!h);

  return {
    model: {
      submodelId: sm.id,
      tree: buildDataTree(sm, ctx),
      items: items.slice(0, 6),
      total: items.length,
      classifications,
      groups: groups.filter((g) => g.items.length),
      images,
      highlights,
    },
    protection,
  };
}

function documentKind(contentType: string | undefined, value: string): string {
  const ct = (contentType ?? '').toLowerCase();
  if (ct.includes('pdf')) return 'PDF';
  if (ct.includes('step') || /\.(stp|step)$/i.test(value)) return 'CAD';
  if (ct.startsWith('image/')) return 'BILD';
  const ext = /\.([a-z0-9]{2,5})(?:$|\?)/i.exec(value)?.[1];
  return ext ? ext.toUpperCase() : 'DATEI';
}

/** Datei in einer Liste (2.0), als File direkt oder in einer Kollektion (1.2 DigitalFile__00__). */
function fileIn(vEls: SubmodelElement[], versionPath: string, ...names: string[]): { el: SubmodelElement; path: string } | undefined {
  const holder = byName(vEls, ...names);
  if (!holder) return undefined;
  const base = `${versionPath}.${holder.idShort}`;
  if (holder.modelType === 'File') return { el: holder, path: base };
  const kids = childrenOf(holder);
  const idx = kids.findIndex((k) => k.modelType === 'File');
  if (idx < 0) return undefined;
  return { el: kids[idx]!, path: childPath(base, holder, kids[idx]!, idx) };
}

function buildDocuments(sm: Submodel, ctx: BuildContext): DocumentItem[] {
  // Vorlage 2.0: Liste „Documents“; Vorlage 1.2: Kollektionen „Document01“ … auf oberster Ebene
  return entries(sm.submodelElements, ['Documents'], ['Document']).map(({ el: doc, path: docPath }) => {
    const dEls = childrenOf(doc);
    const versionsList = byName(dEls, 'DocumentVersions', 'DocumentVersion');
    const isList = versionsList?.modelType === 'SubmodelElementList';
    const version = isList ? childrenOf(versionsList!)[0] : versionsList;
    const versionPath = isList ? `${docPath}.${versionsList!.idShort}[0]` : `${docPath}.${versionsList?.idShort ?? ''}`;
    const vEls = version ? childrenOf(version) : [];

    // 2.0: Liste „Languages“ (manche Instanzen nennen sie „Language“), 1.2: Properties Language01 …
    const langList = [byName(vEls, 'Languages'), byName(vEls, 'Language')].find((e) => e && isContainer(e));
    const languages = (langList ? childrenOf(langList).map((l) => displayValue(l, ctx.locale)) : allByName(vEls, 'Language').map((l) => displayValue(l, ctx.locale)))
      .filter((v): v is string => !!v)
      .map((v) => v.toUpperCase())
      .join(' · ');

    const file = fileIn(vEls, versionPath, 'DigitalFiles', 'DigitalFile');
    const value = typeof file?.el.value === 'string' ? file.el.value : '';
    const preview = fileIn(vEls, versionPath, 'PreviewFile');
    const previewValue = typeof preview?.el.value === 'string' ? preview.el.value : '';

    // VDI 2770 zuerst, sonst die erste Klassifikation
    const classes = entries(dEls, ['DocumentClassifications'], ['DocumentClassification']).map(({ el }) => childrenOf(el));
    const cls = classes.find((c) => /VDI\s?2770/i.test(text(c, ctx.locale, 'ClassificationSystem') ?? '')) ?? classes[0];
    const date = text(vEls, ctx.locale, 'StatusSetDate', 'SetDate');

    const item: DocumentItem = {
      title: text(vEls, ctx.locale, 'Title') ?? text(vEls, ctx.locale, 'Summary', 'Description'),
      subtitle: text(vEls, ctx.locale, 'Subtitle', 'SubTitle'),
      languages,
      kind: documentKind(file?.el.contentType, value),
      href: value ? fileUrl(ctx.baseUrl, sm.id, file!.path, value) : null,
      version: text(vEls, ctx.locale, 'Version', 'DocumentVersionId'),
      date: date ? formatDate(date, ctx.locale) : undefined,
      classId: cls ? text(cls, ctx.locale, 'ClassId') : undefined,
      className: cls ? text(cls, ctx.locale, 'ClassName') : undefined,
    };
    if (previewValue) item.preview = fileUrl(ctx.baseUrl, sm.id, preview!.path, previewValue);

    // weitere Versionen in anderen Sprachen: je Sprache die erste Datei
    if (isList) {
      const files: { language: string; href: string }[] = [];
      childrenOf(versionsList!).forEach((v, vi) => {
        const vp = `${docPath}.${versionsList!.idShort}[${vi}]`;
        const ve = childrenOf(v);
        const ll = [byName(ve, 'Languages'), byName(ve, 'Language')].find((e) => e && isContainer(e));
        const langs = (ll ? childrenOf(ll) : allByName(ve, 'Language')).map((l) => displayValue(l, ctx.locale)).filter((x): x is string => !!x);
        const f = fileIn(ve, vp, 'DigitalFiles', 'DigitalFile');
        const fv = typeof f?.el.value === 'string' ? f.el.value : '';
        if (!fv) return;
        const href = fileUrl(ctx.baseUrl, sm.id, f!.path, fv);
        for (const l of langs) if (!files.some((x) => x.language === l.toUpperCase())) files.push({ language: l.toUpperCase(), href });
      });
      if (new Set(files.map((f) => f.href)).size > 1) item.files = files;
    }
    return item;
  });
}

function buildCarbon(sm: Submodel, ctx: BuildContext): NonNullable<StandardModel['carbon']> | undefined {
  const parts: CarbonPart[] = [];
  const methods = new Set<string>();
  let reference: string | undefined;
  let published: string | undefined;
  let expires: string | undefined;
  const listValues = (el: SubmodelElement | undefined) =>
    !el ? [] : isContainer(el) ? childrenOf(el).map((p) => displayValue(p, ctx.locale)).filter((v): v is string => !!v) : [displayValue(el, ctx.locale)].filter((v): v is string => !!v);
  const walk = (els: SubmodelElement[]) => {
    for (const el of els) {
      if (!isContainer(el)) continue;
      const kids = childrenOf(el);
      const pcf = findChild(kids, { idShort: ['PCFCO2eq'], semantic: ['ABG855'] });
      const tcf = findChild(kids, { idShort: ['TCFCO2eq'], semantic: ['ABG860'] });
      const num = (e: SubmodelElement | undefined) => Number(displayValue(e, ctx.locale));
      const hit = pcf && !Number.isNaN(num(pcf)) ? { kind: 'pcf' as const, el: pcf } : tcf && !Number.isNaN(num(tcf)) ? { kind: 'tcf' as const, el: tcf } : undefined;
      if (!hit) {
        walk(kids);
        continue;
      }
      const phases = listValues(findChild(kids, { idShort: ['LifeCyclePhases', 'PCFLifeCyclePhase', 'PCFLifeCyclePhases', 'PCFLiveCyclePhase'] }));
      parts.push({ kind: hit.kind, phases, value: num(hit.el), label: '' });
      for (const m of listValues(findChild(kids, { idShort: ['PcfCalculationMethods', 'PCFCalculationMethod', 'TCFCalculationMethod'] }))) methods.add(m);
      if (!reference) {
        const qty = displayValue(findChild(kids, { idShort: ['QuantityOfMeasureForCalculation', 'PCFQuantityOfMeasureForCalculation', 'TCFQuantityOfMeasureForCalculation'] }), ctx.locale);
        const unit = displayValue(findChild(kids, { idShort: ['ReferenceImpactUnitForCalculation', 'PCFReferenceValueForCalculation', 'TCFReferenceValueForCalculation'] }), ctx.locale);
        if (unit) reference = qty ? `${formatNumber(qty, ctx.locale)} ${unit}` : unit;
      }
      const pub = displayValue(findChild(kids, { idShort: ['PublicationDate'] }), ctx.locale);
      const exp = displayValue(findChild(kids, { idShort: ['ExpirationDate'] }), ctx.locale);
      if (pub && !published) published = formatDate(pub, ctx.locale);
      if (exp && !expires) expires = formatDate(exp, ctx.locale);
    }
  };
  walk(sm.submodelElements ?? []);
  if (!parts.length) return undefined;
  const total = parts.reduce((s, p) => s + p.value, 0);
  for (const p of parts) p.label = formatNumber(String(p.value), ctx.locale);
  return { submodelId: sm.id, tree: buildDataTree(sm, ctx), total: formatNumber(String(total), ctx.locale), parts, methods: [...methods], reference, published, expires };
}

function labelOfSubmodel(sm: Submodel): string {
  return (sm.idShort ?? '').replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2');
}

export function buildStandardModel(shell: AssetAdministrationShell, submodels: Submodel[], ctx: BuildContext): StandardModel {
  const tiles = ctx.tiles ?? defaultTiles();
  const header = ctx.header ?? defaultHeader();
  const kinds: TileKind[] = ['nameplate', 'handover', 'technical', 'carbon'];
  const tile: Partial<Record<TileKind, Submodel>> = {};
  for (const k of kinds) tile[k] = submodels.find((s) => isTileSubmodel(s, tiles[k]));
  // Kopfwerte nimmt die eingebaute Regel aus dem Typenschild, auch wenn dessen Kachel abgeschaltet ist
  const npSource = tile.nameplate ?? submodels.find((s) => isTileSubmodel(s, defaultTiles().nameplate)) ?? findSubmodel(submodels, { idShort: ['Nameplate'] });
  const np = npSource?.submodelElements;
  const L = ctx.locale;

  const waits = (key: SlotKey) => !!ctx.waitingSlots?.has(key);
  const manufacturer = resolveSlot(header.line1, submodels, L, () => first(np, NP.manufacturer, L), waits('line1'));
  const family = resolveSlot(header.line2, submodels, L, () => first(np, NP.family, L), waits('line2'));
  // Ersatzwerte erst, wenn die Quelle fertig oder fehlgeschlagen ist
  const pending = !!ctx.headerPending;
  const designation = resolveSlot(header.title, submodels, L, () => first(np, NP.designation, L), waits('title')) ?? (pending ? undefined : (shell.idShort ?? ctx.itemId));
  // Seriennummer ist die Item-ID: unter ihr kennt Axon Core das Produkt, das Typenschild kann abweichen
  const serial = resolveSlot(header.serial, submodels, L, () => ctx.itemId, waits('serial'));

  const model: StandardModel = {
    hero: {
      manufacturer,
      family,
      designation,
      serial,
      assetId: shell.assetInformation.globalAssetId,
      assetKind: shell.assetInformation.assetKind,
      thumbnailUrl: ctx.thumbnailUrl,
      pending,
    },
    kpis: [],
    others: [],
  };

  if (tile.nameplate) model.nameplate = buildNameplate(tile.nameplate, ctx);
  let protection: string | undefined;
  if (tile.technical) {
    const t = buildTechnical(tile.technical, ctx);
    protection = t.protection;
    model.technical = t.model;
  }
  if (tile.handover) {
    const docs = buildDocuments(tile.handover, ctx);
    model.documents = { submodelId: tile.handover.id, tree: buildDataTree(tile.handover, ctx), items: docs, total: docs.length };
  }
  if (tile.carbon) {
    const c = buildCarbon(tile.carbon, ctx);
    if (c) model.carbon = c;
  }
  // Alles, was keine der vier Spezialkacheln zeigt, erscheint vollständig als eigener Baum.
  // Weitere Teilmodelle derselben Art ebenfalls: je Art genau eine Spezialkachel.
  const used = new Set<string>();
  if (model.nameplate) used.add(model.nameplate.submodelId);
  if (model.technical) used.add(model.technical.submodelId);
  if (model.documents) used.add(model.documents.submodelId);
  if (model.carbon) used.add(model.carbon.submodelId);
  for (const sm of submodels) {
    if (used.has(sm.id)) continue;
    model.others.push({ submodelId: sm.id, idShort: sm.idShort ?? '', title: pickLang(sm.displayName, L) ?? labelOfSubmodel(sm), tree: buildDataTree(sm, ctx) });
  }

  const year = first(np, NP.year, L) ?? first(np, NP.date, L)?.slice(0, 4);
  model.kpis = resolveKpis(
    header.kpis,
    { protection, documents: model.documents?.total ? String(model.documents.total) : undefined, co2: model.carbon?.total, year },
    submodels,
    L,
  );
  return model;
}
