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
  unitOf,
  type SemanticMatcher,
} from './aasHelpers';

/** Wie die Teilmodelle erkannt werden: semanticId zuerst, idShort als Ersatz. */
export const SM = {
  nameplate: { idShort: ['Nameplate'], semantic: [/nameplate/i, '0173-1#01-AHD205'] },
  technical: { idShort: ['TechnicalData'], semantic: [/TechnicalData/i, '0173-1#01-AHX837'] },
  handover: { idShort: ['HandoverDocumentation'], semantic: [/HandoverDocumentation/i, '0173-1#01-AHF578'] },
  carbon: { idShort: ['CarbonFootprint'], semantic: [/CarbonFootprint/i, '0173-1#01-AHE712'] },
  contact: { idShort: ['ContactInformation', 'ContactInformations'], semantic: [/ContactInformation/i] },
  hierarchy: { idShort: ['HierarchicalStructures'], semantic: [/HierarchicalStructures/i] },
  pcn: { idShort: ['ProductChangeNotifications'], semantic: ['0173-1#01-AHE582', /ProductChangeNotification/i] },
} satisfies Record<string, SemanticMatcher>;

export type KnownSubmodel = keyof typeof SM;

export interface Field {
  /** Schlüssel für die Übersetzung, oder fertiger Text bei freien Daten */
  key: string;
  label?: string;
  value: string;
}

export interface Kpi {
  key: 'protection' | 'documents' | 'co2' | 'year';
  value: string;
}

export interface DocumentItem {
  /** fehlt, wenn die Instanz keinen Titel liefert */
  title?: string;
  kind: string;
  languages: string;
  href: string | null;
}

export interface LifecycleEvent {
  kind: 'produced' | 'record' | 'milestone';
  /** freier Titel (PCN) oder Code des Meilensteins (EOS, LTD, EOP …) */
  text?: string;
  date: string;
  dateLabel: string;
  done: boolean;
}

export interface StandardModel {
  hero: {
    manufacturer?: string;
    family?: string;
    designation: string;
    serial: string;
    productLink?: string;
    /** globalAssetId der Schale, wird beim Klick auf den QR-Code kopiert */
    assetId?: string;
    /** Instance oder Type, steuert die Ecke des ID-Link-Rahmens */
    assetKind?: string;
    thumbnailUrl?: string;
  };
  kpis: Kpi[];
  nameplate?: { submodelId: string; fields: Field[] };
  technical?: { submodelId: string; items: Field[]; total: number };
  documents?: { submodelId: string; items: DocumentItem[]; total: number };
  carbon?: { submodelId: string; total: string; parts: { kind: 'pcf' | 'tcf'; phase?: string; value: number; label: string }[] };
  lifecycle?: { events: LifecycleEvent[] };
  contact?: { submodelId: string; company?: string; person?: string; phone?: string; email?: string; address?: string };
  structure?: { submodelId: string; root: string; children: string[] };
  others: { submodelId: string; idShort: string; title: string; items: Field[] }[];
}

export interface BuildContext {
  baseUrl: string;
  locale: string;
  itemId: string;
  today?: string;
  thumbnailUrl?: string;
}

const NAMEPLATE_FIELDS: { key: string; ids: string[]; kind?: 'date' | 'country' }[] = [
  { key: 'manufacturer', ids: ['ManufacturerName'] },
  { key: 'articleNumber', ids: ['ProductArticleNumberOfManufacturer', 'OrderCodeOfManufacturer', 'ManufacturerArticleNumber'] },
  { key: 'productType', ids: ['ManufacturerProductType'] },
  { key: 'hardware', ids: ['HardwareVersion'] },
  { key: 'firmware', ids: ['FirmwareVersion'] },
  { key: 'software', ids: ['SoftwareVersion'] },
  { key: 'family', ids: ['ManufacturerProductFamily'] },
  { key: 'dateOfManufacture', ids: ['DateOfManufacture'], kind: 'date' },
  { key: 'yearOfConstruction', ids: ['YearOfConstruction'] },
  { key: 'origin', ids: ['CountryOfOrigin'], kind: 'country' },
];

function first(list: SubmodelElement[] | undefined, ids: string[], locale: string): string | undefined {
  for (const id of ids) {
    const v = displayValue(findChild(list, { idShort: [id] }), locale);
    if (v) return v;
  }
  return undefined;
}

/** Alle einfachen Werte eines Teilbaums mit Pfad, in Lesereihenfolge. */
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
        const v = displayValue(el, locale);
        if (v !== undefined) out.push({ el, value: v });
      }
    }
  };
  walk(list ?? []);
  return out;
}

function withUnit(el: SubmodelElement, value: string, locale: string): string {
  const unit = unitOf(el);
  const shown = el.modelType === 'Property' && /^(xs:)?(double|float|decimal|int|integer|long|short)$/.test(el.valueType ?? '') ? formatNumber(value, locale) : value;
  return unit ? `${shown} ${unit}` : shown;
}

function buildNameplate(sm: Submodel, locale: string) {
  const els = sm.submodelElements;
  const fields: Field[] = [];
  for (const f of NAMEPLATE_FIELDS) {
    const v = first(els, f.ids, locale);
    if (!v) continue;
    const value = f.kind === 'date' ? formatDate(v, locale) : f.kind === 'country' ? countryName(v, locale) : v;
    fields.push({ key: f.key, value });
  }
  const markings = findChild(els, { idShort: ['Markings'] });
  const names = childrenOf(markings ?? ({ modelType: 'x' } as SubmodelElement))
    .map((m) => displayValue(findChild(childrenOf(m), { idShort: ['MarkingName'] }), locale))
    .filter((v): v is string => !!v && !isAbsoluteUrl(v));
  if (names.length) fields.push({ key: 'markings', value: names.join(' · ') });
  return fields;
}

const PROTECTION: SemanticMatcher = { semantic: ['BAG975', 'AAP537'], idShort: ['DegreeOfProtection', 'ProtectionClass'] };

function buildTechnical(sm: Submodel, locale: string) {
  const skipGroups = (el: SubmodelElement) =>
    matches(el, { idShort: ['GeneralInformation', 'FurtherInformation', 'ProductClassifications'] }) || el.modelType === 'MultiLanguageProperty' && /TextStatement/i.test(el.idShort ?? '');
  const seen = new Set<string>();
  const items: Field[] = [];
  let protection: string | undefined;
  for (const { el, value } of leafValues(sm.submodelElements, locale, skipGroups)) {
    const label = labelOf(el, locale);
    if (seen.has(label.toLowerCase())) continue;
    seen.add(label.toLowerCase());
    if (!protection && (matches(el, PROTECTION) || /degree.?of.?protection|schutzart/i.test(label))) protection = value;
    items.push({ key: el.idShort ?? label, label, value: withUnit(el, value, locale) });
  }
  return { items, protection };
}

function documentKind(contentType: string | undefined, value: string): string {
  const ct = (contentType ?? '').toLowerCase();
  if (ct.includes('pdf')) return 'PDF';
  if (ct.includes('step') || /\.(stp|step)$/i.test(value)) return 'CAD';
  if (ct.startsWith('image/')) return 'BILD';
  const ext = /\.([a-z0-9]{2,5})(?:$|\?)/i.exec(value)?.[1];
  return ext ? ext.toUpperCase() : 'DATEI';
}

function buildDocuments(sm: Submodel, ctx: BuildContext): DocumentItem[] {
  // Vorlage 2.0: Liste „Documents“; Vorlage 1.2: Kollektionen „Document01“ … auf oberster Ebene
  const docsList = findChild(sm.submodelElements, { idShort: ['Documents'] });
  const docs = docsList
    ? childrenOf(docsList).map((el, i) => ({ el, path: childPath(docsList.idShort ?? '', docsList, el, i) }))
    : (sm.submodelElements ?? []).filter((e) => isContainer(e) && /^Document/i.test(e.idShort ?? '')).map((el) => ({ el, path: el.idShort ?? '' }));
  return docs.map(({ el: doc, path: docPath }) => {
    const versionsList = findChild(childrenOf(doc), { idShort: ['DocumentVersions', 'DocumentVersion'] });
    const versions = versionsList?.modelType === 'SubmodelElementList' ? childrenOf(versionsList) : versionsList ? [versionsList] : [];
    const version = versions[0];
    const versionPath = versionsList?.modelType === 'SubmodelElementList' ? `${docPath}.${versionsList.idShort}[0]` : `${docPath}.${versionsList?.idShort ?? ''}`;
    const vEls = version ? childrenOf(version) : [];
    const title = displayValue(findChild(vEls, { idShort: ['Title'] }), ctx.locale) ?? displayValue(findChild(vEls, { idShort: ['Summary'] }), ctx.locale);
    const langList = findChild(vEls, { idShort: ['Language', 'Languages'] });
    const languages = (langList ? childrenOf(langList).map((l) => displayValue(l, ctx.locale)) : [displayValue(findChild(vEls, { idShort: ['Language'] }), ctx.locale)])
      .filter((v): v is string => !!v)
      .map((v) => v.toUpperCase())
      .join(' · ');
    const filesList = findChild(vEls, { idShort: ['DigitalFiles', 'DigitalFile'] });
    let fileEl: SubmodelElement | undefined;
    let filePath = '';
    if (filesList?.modelType === 'SubmodelElementList') {
      fileEl = childrenOf(filesList)[0];
      filePath = `${versionPath}.${filesList.idShort}[0]`;
    } else if (filesList?.modelType === 'File') {
      fileEl = filesList;
      filePath = `${versionPath}.${filesList.idShort}`;
    }
    const value = typeof fileEl?.value === 'string' ? fileEl.value : '';
    return {
      title,
      languages,
      kind: documentKind(fileEl?.contentType, value),
      href: value ? fileUrl(ctx.baseUrl, sm.id, filePath, value) : null,
    };
  });
}

function buildCarbon(sm: Submodel, locale: string) {
  const parts: NonNullable<StandardModel['carbon']>['parts'] = [];
  const walk = (els: SubmodelElement[]) => {
    for (const el of els) {
      if (!isContainer(el)) continue;
      const kids = childrenOf(el);
      const pcf = findChild(kids, { idShort: ['PCFCO2eq'], semantic: ['ABG855'] });
      const tcf = findChild(kids, { idShort: ['TCFCO2eq'], semantic: ['ABG860'] });
      const phaseEl = findChild(kids, { idShort: ['PCFLifeCyclePhase', 'PCFLifeCyclePhases', 'PCFLiveCyclePhase'] });
      const phase = phaseEl ? (displayValue(phaseEl, locale) ?? childrenOf(phaseEl).map((p) => displayValue(p, locale)).filter(Boolean).join(', ')) : undefined;
      const num = (e: SubmodelElement | undefined) => Number(displayValue(e, locale));
      if (pcf && !Number.isNaN(num(pcf))) parts.push({ kind: 'pcf', phase: phase || undefined, value: num(pcf), label: '' });
      else if (tcf && !Number.isNaN(num(tcf))) parts.push({ kind: 'tcf', value: num(tcf), label: '' });
      else walk(kids);
    }
  };
  walk(sm.submodelElements ?? []);
  if (!parts.length) return undefined;
  const total = parts.reduce((s, p) => s + p.value, 0);
  for (const p of parts) p.label = formatNumber(String(p.value), locale);
  return { total: formatNumber(String(total), locale), parts };
}

function buildContact(sm: Submodel, locale: string) {
  const els = sm.submodelElements;
  const v = (m: SemanticMatcher) => displayValue(findDeep(els, m), locale);
  const street = v({ idShort: ['Street'] });
  const zip = v({ idShort: ['Zipcode'] });
  const city = v({ idShort: ['CityTown'] });
  const contact = {
    company: v({ idShort: ['Company'] }),
    person: [v({ idShort: ['FirstName'] }), v({ idShort: ['NameOfContact'] })].filter(Boolean).join(' ') || undefined,
    phone: v({ idShort: ['TelephoneNumber'] }),
    email: v({ idShort: ['EmailAddress'] }),
    address: [street, [zip, city].filter(Boolean).join(' ')].filter(Boolean).join(', ') || undefined,
  };
  return Object.values(contact).some(Boolean) ? contact : undefined;
}

function buildStructure(sm: Submodel, locale: string) {
  const entry = findChild(sm.submodelElements, { idShort: ['EntryNode'] }) ?? (sm.submodelElements ?? []).find((e) => e.modelType === 'Entity');
  if (!entry) return undefined;
  const name = (e: SubmodelElement) => pickLang(e.displayName, locale) ?? e.idShort ?? '';
  const children = childrenOf(entry).filter((e) => e.modelType === 'Entity').map(name);
  return { root: name(entry), children };
}

function buildLifecycle(nameplate: Submodel | undefined, pcn: Submodel | undefined, ctx: BuildContext): LifecycleEvent[] {
  const today = ctx.today ?? new Date().toISOString().slice(0, 10);
  const events: Omit<LifecycleEvent, 'dateLabel' | 'done'>[] = [];
  const produced = first(nameplate?.submodelElements, ['DateOfManufacture'], ctx.locale);
  if (produced) events.push({ kind: 'produced', date: produced });
  const records = findChild(pcn?.submodelElements, { idShort: ['Records'] });
  for (const rec of records ? childrenOf(records) : []) {
    const kids = childrenOf(rec);
    const date = displayValue(findChild(kids, { idShort: ['DateOfRecord'] }), ctx.locale);
    const info = findChild(kids, { idShort: ['PcnChangeInformation'] });
    const title = displayValue(findChild(info ? childrenOf(info) : [], { idShort: ['ChangeTitle'] }), ctx.locale) ?? displayValue(findChild(kids, { idShort: ['PcnType'] }), ctx.locale);
    if (date) events.push({ kind: 'record', text: title, date });
    const milestones = findChild(kids, { idShort: ['LifeCycleData'] });
    for (const m of milestones ? childrenOf(milestones) : []) {
      const mk = childrenOf(m);
      const code = displayValue(findChild(mk, { idShort: ['MilestoneClassification'] }), ctx.locale);
      const d = displayValue(findChild(mk, { idShort: ['DateOfValidity'] }), ctx.locale);
      if (code && d) events.push({ kind: 'milestone', text: code, date: d });
    }
  }
  // Gleiche Meilensteine mehrerer Meldungen nur einmal
  const unique = events.filter((e, i) => events.findIndex((x) => x.kind === e.kind && x.text === e.text && x.date === e.date) === i);
  return unique
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((e) => ({ ...e, dateLabel: formatDate(e.date, ctx.locale), done: e.date.slice(0, 10) <= today }));
}

function buildOther(sm: Submodel, locale: string) {
  const items = leafValues(sm.submodelElements, locale)
    .slice(0, 6)
    .map(({ el, value }) => ({ key: el.idShort ?? '', label: labelOf(el, locale) || el.modelType, value: withUnit(el, value, locale) }));
  return { submodelId: sm.id, idShort: sm.idShort ?? '', title: pickLang(sm.displayName, locale) ?? labelOfSubmodel(sm), items };
}

function labelOfSubmodel(sm: Submodel): string {
  return (sm.idShort ?? '').replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2');
}

export function buildStandardModel(shell: AssetAdministrationShell, submodels: Submodel[], ctx: BuildContext): StandardModel {
  const known: Partial<Record<KnownSubmodel, Submodel>> = {};
  for (const key of Object.keys(SM) as KnownSubmodel[]) known[key] = findSubmodel(submodels, SM[key]);
  const np = known.nameplate?.submodelElements;

  const manufacturer = first(np, ['ManufacturerName'], ctx.locale);
  const family = first(np, ['ManufacturerProductFamily', 'ManufacturerProductRoot'], ctx.locale);
  const designation = first(np, ['ManufacturerProductDesignation', 'ManufacturerProductType'], ctx.locale) ?? shell.idShort ?? ctx.itemId;
  const serial = first(np, ['SerialNumber'], ctx.locale) ?? ctx.itemId;
  const uri = first(np, ['URIOfTheProduct'], ctx.locale);
  const productLink = uri && isAbsoluteUrl(uri) && !/\s/.test(uri) ? uri : shell.assetInformation.globalAssetId;

  const model: StandardModel = {
    hero: {
      manufacturer,
      family,
      designation,
      serial,
      productLink,
      assetId: shell.assetInformation.globalAssetId,
      assetKind: shell.assetInformation.assetKind,
      thumbnailUrl: ctx.thumbnailUrl,
    },
    kpis: [],
    others: [],
  };

  if (known.nameplate) {
    const fields = buildNameplate(known.nameplate, ctx.locale);
    if (fields.length) model.nameplate = { submodelId: known.nameplate.id, fields };
  }
  let protection: string | undefined;
  if (known.technical) {
    const t = buildTechnical(known.technical, ctx.locale);
    protection = t.protection;
    if (t.items.length) model.technical = { submodelId: known.technical.id, items: t.items.slice(0, 4), total: t.items.length };
  }
  if (known.handover) {
    const docs = buildDocuments(known.handover, ctx);
    // alle Dokumente; die Kachel zeigt die ersten vier und klappt den Rest auf, wenn es keine Experten-Ansicht gibt
    if (docs.length) model.documents = { submodelId: known.handover.id, items: docs, total: docs.length };
  }
  if (known.carbon) {
    const c = buildCarbon(known.carbon, ctx.locale);
    if (c) model.carbon = { submodelId: known.carbon.id, ...c };
  }
  const events = buildLifecycle(known.nameplate, known.pcn, ctx);
  if (events.length) model.lifecycle = { events };
  if (known.contact) {
    const c = buildContact(known.contact, ctx.locale);
    if (c) model.contact = { submodelId: known.contact.id, ...c };
  }
  if (known.hierarchy) {
    const s = buildStructure(known.hierarchy, ctx.locale);
    if (s) model.structure = { submodelId: known.hierarchy.id, ...s };
  }

  const used = new Set(Object.values(known).map((s) => s?.id));
  for (const sm of submodels) {
    if (used.has(sm.id)) continue;
    const o = buildOther(sm, ctx.locale);
    if (o.items.length) model.others.push(o);
  }

  if (protection) model.kpis.push({ key: 'protection', value: protection });
  if (model.documents) model.kpis.push({ key: 'documents', value: String(model.documents.total) });
  if (model.carbon) model.kpis.push({ key: 'co2', value: model.carbon.total });
  const year = first(np, ['YearOfConstruction'], ctx.locale) ?? first(np, ['DateOfManufacture'], ctx.locale)?.slice(0, 4);
  if (year) model.kpis.push({ key: 'year', value: year });

  return model;
}
