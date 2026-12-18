/**
 * Digitaler Produktpass als JSON nach EN 18223:2026, zusammengesetzt nach IDTA 02099-1: Kopf aus den
 * DPP-Metadaten, danach je Inhalt das Teilmodell unter seiner contentSpecificationId. Zwei Darstellungen:
 * kompakt (5.2.2, elementId als Schlüssel) und voll (Anhang A, jedes Element mit objectType,
 * dictionaryReference und valueDataType). Rein, ohne Netz, damit Server und Tests dieselbe Logik nutzen.
 */
import { base64Url } from './aasId';
import { childrenOf, semanticIdOf } from './aasHelpers';
import type { LangString, Submodel, SubmodelElement } from './aasTypes';
import { inContent, type DppMeta } from './dppModel';

/** Item-ID aus einer Pass-ID der Form …/dpp?itemId=<ItemID>, wie die Route /dpp der App. */
export function itemIdFromDppId(dppId: string): string | null {
  try {
    const id = new URL(dppId.trim()).searchParams.get('itemId');
    return id ? id : null;
  } catch {
    return null;
  }
}

/** Item-ID aus einer Produktkennung (Asset-ID) der Form <ID-Domain>/<ItemID>, wie die Route /at/:itemId der App. */
export function itemIdFromProductId(productId: string): string | null {
  try {
    const u = new URL(productId.trim());
    if (u.search || u.hash) return null;
    const last = u.pathname.split('/').filter(Boolean).at(-1);
    return last ? decodeURIComponent(last) : null;
  } catch {
    return null;
  }
}

/** Darstellung des Passes nach EN 18223 */
export type Representation = 'compressed' | 'full';

const INTEGER = /^xs:(integer|int|long|short|byte|nonNegativeInteger|nonPositiveInteger|positiveInteger|negativeInteger|unsignedLong|unsignedInt|unsignedShort|unsignedByte)$/;
const DECIMAL = /^xs:(decimal|double|float)$/;

/** Wert als JSON-Typ nach EN 18223, 5.2.3; große Ganzzahlen bleiben Text. */
function typedValue(v: string, t = ''): unknown {
  if (t === 'xs:boolean') return v === 'true' ? true : v === 'false' ? false : v;
  if (INTEGER.test(t) || DECIMAL.test(t)) {
    const n = Number(v);
    if (v.trim() === '' || !Number.isFinite(n)) return v;
    if (INTEGER.test(t) && !Number.isSafeInteger(n)) return v;
    return n;
  }
  return v;
}

/** Text eines Elements, sofern es einen hat; leer zählt als fehlend (value ist Pflicht). */
const present = (v: unknown): v is string => typeof v === 'string' && v !== '';

/** idShortPath eines Kindes: Listen zählen mit [i], alles andere mit .idShort */
function childPath(parentPath: string, parent: SubmodelElement | null, child: SubmodelElement, index: number): string {
  if (parent?.modelType === 'SubmodelElementList') return `${parentPath}[${index}]`;
  const id = child.idShort ?? `[${index}]`;
  return parentPath ? `${parentPath}.${id}` : id;
}

interface Ctx {
  baseUrl: string;
  submodelId: string;
}

/** RelatedResource einer Datei: verlinkt, nicht eingebettet; relative Pfade über /attachment der Instanz. */
function relatedResource(el: SubmodelElement, path: string, ctx: Ctx): Record<string, unknown> | undefined {
  if (!present(el.value)) return undefined;
  const url = /^https?:\/\//i.test(el.value)
    ? el.value
    : `${ctx.baseUrl}/submodels/${base64Url(ctx.submodelId)}/submodel-elements/${encodeURIComponent(path)}/attachment`;
  const out: Record<string, unknown> = { contentType: el.contentType ?? 'application/octet-stream', url };
  if (el.idShort) out.resourceTitle = el.idShort;
  return out;
}

const langValues = (el: SubmodelElement) => ((el.value as LangString[] | undefined) ?? []).map((l) => ({ value: l.text, language: l.language }));

/** Text einer Referenz: Wert ihres letzten Schlüssels, also das, worauf sie zeigt. */
function referenceText(el: SubmodelElement): string | undefined {
  const keys = (el.value as { keys?: { value?: string }[] } | undefined)?.keys;
  const last = keys?.at(-1)?.value;
  return present(last) ? last : undefined;
}

/**
 * Ein Element in der kompakten Form; undefined: entfällt. Ohne Gegenstück in EN 18223 entfallen
 * Operation, Capability, Ereignis und Beziehungen; AAS-Eigenheiten wie entityType bleiben draußen.
 */
function compressed(el: SubmodelElement, path: string, ctx: Ctx): unknown {
  switch (el.modelType) {
    case 'Property':
      return present(el.value) ? typedValue(el.value, el.valueType) : undefined;
    case 'MultiLanguageProperty':
      // MultiLanguageDataElement: [{ value, language }]; hier weicht die Norm von Value-Only ab
      return langValues(el);
    case 'File':
      return relatedResource(el, path, ctx);
    case 'Blob':
      return present(el.value) ? el.value : undefined;
    case 'Range': {
      const o: Record<string, unknown> = {};
      if (present(el.min)) o.min = typedValue(el.min, el.valueType);
      if (present(el.max)) o.max = typedValue(el.max, el.valueType);
      return o;
    }
    case 'SubmodelElementCollection':
    case 'Entity':
      return collection(childrenOf(el), el, path, ctx);
    case 'SubmodelElementList':
      return childrenOf(el)
        .map((c, i) => compressed(c, childPath(path, el, c, i), ctx))
        .filter((v) => v !== undefined);
    case 'ReferenceElement':
      return referenceText(el);
    default:
      return undefined;
  }
}

function collection(list: SubmodelElement[], parent: SubmodelElement | null, path: string, ctx: Ctx): Record<string, unknown> {
  const o: Record<string, unknown> = {};
  list.forEach((c, i) => {
    if (!c.idShort) return;
    const v = compressed(c, childPath(path, parent, c, i), ctx);
    if (v !== undefined) o[c.idShort] = v;
  });
  return o;
}

/** Teilmodell in der kompakten Form von EN 18223: Elemente nach idShort, Metadaten stehen im Wörterbuch. */
export function compressedSubmodel(sm: Submodel, baseUrl: string): Record<string, unknown> {
  return collection(sm.submodelElements ?? [], null, '', { baseUrl: baseUrl.replace(/\/+$/, ''), submodelId: sm.id });
}

type Node = Record<string, unknown>;

/** Kopf eines Elements der vollen Form in fester Reihenfolge; leere Angaben entfallen. */
function node(elementId: string, objectType: string, dictionaryReference: string, valueDataType: string | undefined, content: Node): Node {
  const n: Node = { elementId, objectType };
  if (dictionaryReference) n.dictionaryReference = dictionaryReference;
  if (valueDataType) n.valueDataType = valueDataType;
  return Object.assign(n, content);
}

/**
 * Ein Element in der vollen Form nach Anhang A; undefined: entfällt wie in der kompakten Form.
 * Auslegung, wo der Anhang uneinheitlich ist: Kinder stehen immer unter elements, valueDataType in der
 * XSD-Schreibweise der AAS, Listeneinträge ohne idShort tragen ihren Index als elementId.
 */
function expanded(el: SubmodelElement, elementId: string, path: string, ctx: Ctx): Node | undefined {
  const dict = semanticIdOf(el);
  switch (el.modelType) {
    case 'Property':
      return present(el.value) ? node(elementId, 'SingleValuedDataElement', dict, el.valueType, { value: typedValue(el.value, el.valueType) }) : undefined;
    case 'MultiLanguageProperty':
      return node(elementId, 'MultiLanguageDataElement', dict, 'xs:string', { value: langValues(el) });
    case 'File': {
      const r = relatedResource(el, path, ctx);
      return r ? node(elementId, 'RelatedResource', dict, undefined, r) : undefined;
    }
    case 'Blob':
      return present(el.value) ? node(elementId, 'SingleValuedDataElement', dict, 'xs:base64Binary', { value: el.value }) : undefined;
    case 'Range': {
      const bound = (id: 'min' | 'max') => {
        const v = el[id];
        return present(v) ? node(id, 'SingleValuedDataElement', '', el.valueType, { value: typedValue(v, el.valueType) }) : undefined;
      };
      return node(elementId, 'DataElementCollection', dict, undefined, { elements: [bound('min'), bound('max')].filter(Boolean) });
    }
    case 'SubmodelElementCollection':
    case 'Entity':
      return node(elementId, 'DataElementCollection', dict, undefined, { elements: expandedChildren(childrenOf(el), el, path, ctx) });
    case 'SubmodelElementList':
      return node(elementId, 'MultiValuedDataElement', dict, el.valueTypeListElement as string | undefined, {
        elements: expandedChildren(childrenOf(el), el, path, ctx),
      });
    case 'ReferenceElement': {
      const v = referenceText(el);
      return v ? node(elementId, 'SingleValuedDataElement', dict, 'xs:string', { value: v }) : undefined;
    }
    default:
      return undefined;
  }
}

function expandedChildren(list: SubmodelElement[], parent: SubmodelElement | null, path: string, ctx: Ctx): Node[] {
  const inList = parent?.modelType === 'SubmodelElementList';
  return list.flatMap((c, i) => {
    const id = inList ? (c.idShort ?? String(i)) : c.idShort;
    if (!id) return [];
    const n = expanded(c, id, childPath(path, parent, c, i), ctx);
    return n ? [n] : [];
  });
}

/** Teilmodell in der vollen Form: eine DataElementCollection mit der contentSpecificationId als elementId. */
export function expandedSubmodel(sm: Submodel, contentId: string, baseUrl: string): Node {
  const ctx = { baseUrl: baseUrl.replace(/\/+$/, ''), submodelId: sm.id };
  return node(contentId, 'DataElementCollection', semanticIdOf(sm), undefined, { elements: expandedChildren(sm.submodelElements ?? [], null, '', ctx) });
}

/** Vergleich von Fassungen wie 1.10 > 1.9; fehlende Angaben zählen als älteste. */
function versionKey(sm: Submodel): number[] {
  const parts = [sm.administration?.version, sm.administration?.revision].map((p) => (p ?? '').split('.').map((n) => Number.parseInt(n, 10) || 0));
  return [...parts[0]!, -1, ...parts[1]!];
}

function newer(a: Submodel, b: Submodel): boolean {
  const ka = versionKey(a);
  const kb = versionKey(b);
  for (let i = 0; i < Math.max(ka.length, kb.length); i++) {
    const d = (ka[i] ?? 0) - (kb[i] ?? 0);
    if (d !== 0) return d > 0;
  }
  return true; // gleich: das spätere gewinnt
}

/** Kopf des Passes nach EN 18223, 4.1.2.1, in der Reihenfolge der Norm. Leere optionale Angaben entfallen. */
export function passportHeader(meta: DppMeta): Record<string, unknown> {
  const h: Record<string, unknown> = {
    digitalProductPassportId: meta.passportId,
    uniqueProductIdentifier: meta.productId,
    granularity: meta.granularity,
    dppSchemaVersion: meta.schemaVersion,
    dppStatus: meta.status,
    lastUpdated: meta.lastUpdate,
    economicOperatorId: meta.operatorId,
  };
  if (meta.facilityId) h.facilityId = meta.facilityId;
  if (meta.contentIds.length) h.contentSpecificationIds = meta.contentIds;
  return h;
}

/**
 * Vollständiger Pass: Kopf, danach je contentSpecificationId das passende Teilmodell. Kompakt steht es unter
 * diesem Schlüssel, voll als Eintrag in elements. Bei mehreren Teilmodellen mit derselben semanticId gilt
 * das neueste (IDTA 02099-1); fehlt eins, entfällt der Abschnitt.
 */
export function assemblePassport(meta: DppMeta, submodels: Submodel[], baseUrl: string, representation: Representation = 'compressed'): Record<string, unknown> {
  const out = passportHeader(meta);
  const sections: Node[] = [];
  for (const id of meta.contentIds) {
    let pick: Submodel | undefined;
    for (const sm of submodels) if (inContent(semanticIdOf(sm), [id]) && (!pick || newer(sm, pick))) pick = sm;
    if (!pick) continue;
    if (representation === 'full') sections.push(expandedSubmodel(pick, id, baseUrl));
    else out[id] = compressedSubmodel(pick, baseUrl);
  }
  if (representation === 'full') out.elements = sections;
  return out;
}
