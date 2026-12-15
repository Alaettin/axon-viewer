import { base64Url } from '@axon-viewer/shared';
import type { LangString, Reference, Submodel, SubmodelElement } from './aasTypes';

/** Text in der gewünschten Sprache, sonst Englisch, Deutsch oder der erste Eintrag. */
export function pickLang(list: LangString[] | undefined | null, locale: string): string | undefined {
  if (!Array.isArray(list) || list.length === 0) return undefined;
  const lang = locale.slice(0, 2).toLowerCase();
  const by = (l: string) => list.find((s) => s.language?.toLowerCase().startsWith(l))?.text;
  // gewählte Sprache, dann Englisch, dann der erste vorhandene Eintrag
  return by(lang) ?? by('en') ?? list[0]?.text;
}

export function semanticIdOf(x: { semanticId?: Reference } | undefined): string {
  return x?.semanticId?.keys?.[0]?.value ?? '';
}

export function isContainer(el: SubmodelElement): boolean {
  return el.modelType === 'SubmodelElementCollection' || el.modelType === 'SubmodelElementList' || el.modelType === 'Entity';
}

/** Kinder eines Elements: Kollektion und Liste über value, Entity über statements. */
export function childrenOf(el: SubmodelElement): SubmodelElement[] {
  if (el.modelType === 'Entity') return Array.isArray(el.statements) ? el.statements : [];
  if (el.modelType === 'SubmodelElementCollection' || el.modelType === 'SubmodelElementList') {
    return Array.isArray(el.value) ? (el.value as SubmodelElement[]) : [];
  }
  return [];
}

/** Lesbarer Wert eines einfachen Elements, oder undefined. */
export function displayValue(el: SubmodelElement | undefined, locale: string): string | undefined {
  if (!el) return undefined;
  switch (el.modelType) {
    case 'Property':
      return typeof el.value === 'string' && el.value.trim() !== '' ? el.value : undefined;
    case 'MultiLanguageProperty':
      return pickLang(el.value as LangString[] | undefined, locale);
    case 'Range':
      if (el.min == null && el.max == null) return undefined;
      return `${el.min ?? '…'} … ${el.max ?? '…'}`;
    case 'File':
      return typeof el.value === 'string' && el.value !== '' ? el.value : undefined;
    default:
      return undefined;
  }
}

export interface SemanticMatcher {
  idShort?: string[];
  semantic?: (string | RegExp)[];
}

export function matches(x: { idShort?: string; semanticId?: Reference }, m: SemanticMatcher): boolean {
  const sem = semanticIdOf(x);
  if (sem && m.semantic?.some((p) => (typeof p === 'string' ? sem.includes(p) : p.test(sem)))) return true;
  return !!x.idShort && !!m.idShort?.some((n) => n.toLowerCase() === x.idShort!.toLowerCase());
}

/** Erstes Element in dieser Ebene, das passt. */
export function findChild(list: SubmodelElement[] | undefined, m: SemanticMatcher): SubmodelElement | undefined {
  return list?.find((e) => matches(e, m));
}

/** Tiefensuche über alle Ebenen. */
export function findDeep(list: SubmodelElement[] | undefined, m: SemanticMatcher): SubmodelElement | undefined {
  for (const e of list ?? []) {
    if (matches(e, m)) return e;
    const hit = findDeep(childrenOf(e), m);
    if (hit) return hit;
  }
  return undefined;
}

export function findSubmodel(list: Submodel[], m: SemanticMatcher): Submodel | undefined {
  return list.find((s) => matches(s, m));
}

/** idShortPath eines Kindes: Listen zählen mit [i], alles andere mit .idShort */
export function childPath(parentPath: string, parent: SubmodelElement | null, child: SubmodelElement, index: number): string {
  if (parent?.modelType === 'SubmodelElementList') return `${parentPath}[${index}]`;
  const id = child.idShort ?? `[${index}]`;
  return parentPath ? `${parentPath}.${id}` : id;
}

export function isAbsoluteUrl(v: string): boolean {
  return /^https?:\/\//i.test(v);
}

/** Abrufweg einer Datei: absolute Werte direkt, relative über /attachment der Instanz. */
export function fileUrl(baseUrl: string, submodelId: string, idShortPath: string, value: string): string {
  if (isAbsoluteUrl(value)) return value;
  return `${baseUrl}/submodels/${base64Url(submodelId)}/submodel-elements/${encodeURIComponent(idShortPath)}/attachment`;
}

/** Aus „Max_operating_temperature_AAC821_v007“ wird „Max operating temperature“. */
export function humanizeIdShort(id: string): string {
  const ohneEclass = id.replace(/_[A-Z]{3}\d{3}_v\d+$/, '').replace(/__\d+__$/, '');
  const mitLuecken = ohneEclass.replace(/_+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').trim();
  return mitLuecken.charAt(0).toUpperCase() + mitLuecken.slice(1);
}

/** Anzeigename: displayName, sonst Bezeichnung aus der Datenspezifikation, sonst idShort lesbar gemacht. */
export function labelOf(el: SubmodelElement, locale: string): string {
  const dn = pickLang(el.displayName, locale);
  if (dn) return dn;
  for (const ds of el.embeddedDataSpecifications ?? []) {
    const pn = pickLang(ds.dataSpecificationContent?.preferredName, locale);
    if (pn) return pn;
  }
  return humanizeIdShort(el.idShort ?? '');
}

export function unitOf(el: SubmodelElement): string | undefined {
  for (const ds of el.embeddedDataSpecifications ?? []) {
    const u = ds.dataSpecificationContent?.unit;
    if (u) return u;
  }
  return undefined;
}

export function formatDate(value: string, locale: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!m) return value;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return new Intl.DateTimeFormat(locale, { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' }).format(d);
}

/** Ländername aus ISO-Code, sonst der Wert selbst. */
export function countryName(value: string, locale: string): string {
  if (/^[A-Z]{2}$/.test(value)) {
    try {
      return new Intl.DisplayNames([locale], { type: 'region' }).of(value) ?? value;
    } catch {
      return value;
    }
  }
  return value;
}

/** Zahl mit Komma oder Punkt je Sprache, Text bleibt Text. */
export function formatNumber(value: string, locale: string, digits = 2): string {
  const n = Number(value);
  if (value.trim() === '' || Number.isNaN(n)) return value;
  return new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(n);
}
