import type { Reference, Submodel, SubmodelElement } from './aasTypes';
import { childPath, childrenOf, displayValue, fileUrl, formatNumber, isAbsoluteUrl, labelOf, unitOf } from './aasHelpers';

/**
 * Ein Element eines Teilmodells, lesbar aufbereitet für „Alle Daten anzeigen“.
 * Jedes Element des Teilmodells erscheint genau einmal, auch ohne Wert.
 */
export interface DataNode {
  key: string;
  label: string;
  modelType: string;
  /** lesbarer Wert; fehlt bei Gruppen und leeren Elementen */
  value?: string;
  /** Datei zum Öffnen (File) oder Link (Property mit URL) */
  href?: string;
  /** Inhaltstyp einer Datei, für die Kennung PDF, BILD … */
  contentType?: string;
  children?: DataNode[];
}

export interface TreeContext {
  baseUrl: string;
  locale: string;
}

const NUMERIC = /^(xs:)?(double|float|decimal|int|integer|long|short|byte|unsigned\w*|positiveInteger|nonNegativeInteger)$/;

function referenceText(r: Reference | undefined): string | undefined {
  const keys = r?.keys ?? [];
  return keys.length ? keys.map((k) => k.value).join(' / ') : undefined;
}

/** Wert eines einfachen Elements mit Einheit und Zahlenformat der Sprache. */
export function readableValue(el: SubmodelElement, locale: string): string | undefined {
  switch (el.modelType) {
    case 'Property': {
      const v = displayValue(el, locale);
      if (v === undefined) return undefined;
      const unit = unitOf(el);
      const shown = NUMERIC.test(el.valueType ?? '') ? formatNumber(v, locale, 6) : v;
      return unit ? `${shown} ${unit}` : shown;
    }
    case 'Range': {
      const v = displayValue(el, locale);
      const unit = unitOf(el);
      return v && unit ? `${v} ${unit}` : v;
    }
    case 'MultiLanguageProperty':
    case 'File':
      return displayValue(el, locale);
    case 'Blob':
      return el.contentType || undefined;
    case 'ReferenceElement':
      return referenceText(el.value as Reference | undefined);
    case 'RelationshipElement':
    case 'AnnotatedRelationshipElement': {
      const a = referenceText(el.first);
      const b = referenceText(el.second);
      return a || b ? `${a ?? '…'} → ${b ?? '…'}` : undefined;
    }
    case 'Entity':
      return el.globalAssetId || undefined;
    default:
      return undefined;
  }
}

function nodeOf(sm: Submodel, el: SubmodelElement, path: string, ctx: TreeContext, listIndex: number | null): DataNode {
  const base = labelOf(el, ctx.locale);
  const label = listIndex !== null && !el.idShort ? `#${listIndex + 1}` : base || el.modelType;
  const node: DataNode = { key: path, label, modelType: el.modelType };
  const value = readableValue(el, ctx.locale);
  if (value !== undefined) node.value = value;
  if (el.modelType === 'File' && value) {
    node.href = fileUrl(ctx.baseUrl, sm.id, path, value);
    if (el.contentType) node.contentType = el.contentType;
  } else if (el.modelType === 'Property' && value && isAbsoluteUrl(value) && !/\s/.test(value)) {
    node.href = value;
  }
  const kids = childrenOf(el);
  if (kids.length) {
    node.children = kids.map((c, i) => nodeOf(sm, c, childPath(path, el, c, i), ctx, el.modelType === 'SubmodelElementList' ? i : null));
  }
  return node;
}

/** Vollständiger Baum eines Teilmodells. */
export function buildDataTree(sm: Submodel, ctx: TreeContext): DataNode[] {
  return (sm.submodelElements ?? []).map((el, i) => nodeOf(sm, el, childPath('', null, el, i), ctx, null));
}

export function countNodes(nodes: DataNode[]): number {
  return nodes.reduce((n, x) => n + 1 + countNodes(x.children ?? []), 0);
}
