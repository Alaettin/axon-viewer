/**
 * Digitaler Produktpass als JSON nach EN 18223:2026 in der kompakten Form (5.2), zusammengesetzt
 * nach IDTA 02099-1: Kopf aus den DPP-Metadaten, danach je Inhalt das Teilmodell unter seiner
 * contentSpecificationId. Rein, ohne Netz, damit Server und Tests dieselbe Logik nutzen.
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

const INTEGER = /^xs:(integer|int|long|short|byte|nonNegativeInteger|nonPositiveInteger|positiveInteger|negativeInteger|unsignedLong|unsignedInt|unsignedShort|unsignedByte)$/;
const DECIMAL = /^xs:(decimal|double|float)$/;

/** Wert einer Property als JSON-Typ nach EN 18223, 5.2.3; große Dezimalzahlen bleiben Text. */
function propertyValue(el: SubmodelElement): unknown {
  const v = el.value;
  if (typeof v !== 'string') return v ?? null;
  const t = el.valueType ?? '';
  if (t === 'xs:boolean') return v === 'true' ? true : v === 'false' ? false : v;
  if (INTEGER.test(t) || DECIMAL.test(t)) {
    const n = Number(v);
    if (v.trim() === '' || !Number.isFinite(n)) return v;
    if (INTEGER.test(t) && !Number.isSafeInteger(n)) return v;
    return n;
  }
  return v;
}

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

/** Ein Element in der kompakten Form; undefined: entfällt (Operation, Capability, Ereignis). */
function compressed(el: SubmodelElement, path: string, ctx: Ctx): unknown {
  switch (el.modelType) {
    case 'Property':
      return propertyValue(el);
    case 'MultiLanguageProperty':
      // MultiLanguageDataElement: [{ value, language }]; hier weicht die Norm von Value-Only ab
      return ((el.value as LangString[] | undefined) ?? []).map((l) => ({ value: l.text, language: l.language }));
    case 'File': {
      // RelatedResource: Dokument wird verlinkt, nicht eingebettet; relative Pfade über /attachment der Instanz
      const value = typeof el.value === 'string' ? el.value : '';
      if (!value) return null;
      const url = /^https?:\/\//i.test(value)
        ? value
        : `${ctx.baseUrl}/submodels/${base64Url(ctx.submodelId)}/submodel-elements/${encodeURIComponent(path)}/attachment`;
      const out: Record<string, unknown> = { contentType: el.contentType ?? 'application/octet-stream', url };
      if (el.idShort) out.resourceTitle = el.idShort;
      return out;
    }
    case 'Blob':
      return { contentType: el.contentType ?? null, value: el.value ?? null };
    case 'Range':
      return { min: el.min ?? null, max: el.max ?? null };
    case 'SubmodelElementCollection':
      return collection(childrenOf(el), el, path, ctx);
    case 'SubmodelElementList':
      return childrenOf(el)
        .map((c, i) => compressed(c, childPath(path, el, c, i), ctx))
        .filter((v) => v !== undefined);
    case 'Entity':
      return { statements: collection(childrenOf(el), el, path, ctx), entityType: el.entityType, globalAssetId: el.globalAssetId };
    case 'ReferenceElement':
      return el.value ?? null;
    case 'RelationshipElement':
    case 'AnnotatedRelationshipElement':
      return { first: el.first, second: el.second };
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
 * Vollständiger Pass: Kopf, danach je contentSpecificationId das passende Teilmodell unter diesem Schlüssel.
 * Bei mehreren Teilmodellen mit derselben semanticId gilt das neueste (IDTA 02099-1); fehlt eins, entfällt der Schlüssel.
 */
export function assemblePassport(meta: DppMeta, submodels: Submodel[], baseUrl: string): Record<string, unknown> {
  const out = passportHeader(meta);
  for (const id of meta.contentIds) {
    let pick: Submodel | undefined;
    for (const sm of submodels) if (inContent(semanticIdOf(sm), [id]) && (!pick || newer(sm, pick))) pick = sm;
    if (pick) out[id] = compressedSubmodel(pick, baseUrl);
  }
  return out;
}
