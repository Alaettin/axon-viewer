import type { LangString, Submodel, SubmodelElement } from './aasTypes';
import { childPath, childrenOf, isContainer, semanticIdOf } from './aasHelpers';

export const BADGES: Record<string, string> = {
  Submodel: 'SM',
  Property: 'Prop',
  MultiLanguageProperty: 'MLP',
  Range: 'Range',
  File: 'File',
  Blob: 'Blob',
  ReferenceElement: 'Ref',
  RelationshipElement: 'Rel',
  AnnotatedRelationshipElement: 'ARel',
  SubmodelElementCollection: 'SMC',
  SubmodelElementList: 'SML',
  Entity: 'Ent',
  Operation: 'Op',
  Capability: 'Cap',
  BasicEventElement: 'Evt',
};

export interface TreeNode {
  /** eindeutig: Teilmodell-ID plus idShortPath */
  key: string;
  submodelId: string;
  /** idShortPath, leer beim Teilmodell selbst */
  path: string;
  label: string;
  modelType: string;
  badge: string;
  depth: number;
  hasChildren: boolean;
  expanded: boolean;
}

export const nodeKey = (submodelId: string, path: string) => `${submodelId}#${path}`;

interface Raw {
  key: string;
  submodelId: string;
  path: string;
  label: string;
  modelType: string;
  depth: number;
  el: SubmodelElement | Submodel;
  children: Raw[];
  parent?: Raw;
}

function buildRaw(submodels: Submodel[]): Raw[] {
  return submodels.map((sm) => {
    const root: Raw = { key: nodeKey(sm.id, ''), submodelId: sm.id, path: '', label: sm.idShort ?? sm.id, modelType: 'Submodel', depth: 0, el: sm, children: [] };
    const add = (parent: Raw, parentEl: SubmodelElement | null, list: SubmodelElement[]) => {
      list.forEach((el, i) => {
        const path = childPath(parent.path, parentEl, el, i);
        const label = parentEl?.modelType === 'SubmodelElementList' ? `[${i}]${el.idShort ? ` ${el.idShort}` : ''}` : (el.idShort ?? `[${i}]`);
        const node: Raw = { key: nodeKey(sm.id, path), submodelId: sm.id, path, label, modelType: el.modelType, depth: parent.depth + 1, el, children: [], parent };
        parent.children.push(node);
        if (isContainer(el)) add(node, el, childrenOf(el));
      });
    };
    add(root, null, sm.submodelElements ?? []);
    return root;
  });
}

function matchesFilter(r: Raw, q: string): boolean {
  if (r.label.toLowerCase().includes(q)) return true;
  return semanticIdOf(r.el as SubmodelElement).toLowerCase().includes(q);
}

/** Sichtbare Zeilen des Baums. Mit Filter: Treffer samt Vorfahren, alles aufgeklappt. */
export function visibleTree(submodels: Submodel[], expanded: Set<string>, filter = ''): TreeNode[] {
  const q = filter.trim().toLowerCase();
  const out: TreeNode[] = [];
  const keep = new Set<string>();
  const roots = buildRaw(submodels);
  if (q) {
    const mark = (r: Raw) => {
      for (const c of r.children) mark(c);
      if (matchesFilter(r, q)) for (let p: Raw | undefined = r; p; p = p.parent) keep.add(p.key);
    };
    roots.forEach(mark);
  }
  const visit = (r: Raw) => {
    if (q && !keep.has(r.key)) return;
    const open = q ? true : expanded.has(r.key);
    out.push({
      key: r.key,
      submodelId: r.submodelId,
      path: r.path,
      label: r.label,
      modelType: r.modelType,
      badge: BADGES[r.modelType] ?? r.modelType.slice(0, 4),
      depth: r.depth,
      hasChildren: r.children.length > 0,
      expanded: open,
    });
    if (open) r.children.forEach(visit);
  };
  roots.forEach(visit);
  return out;
}

export function countElements(submodels: Submodel[]): number {
  let n = 0;
  const walk = (list: SubmodelElement[]) => {
    for (const el of list) {
      n++;
      walk(childrenOf(el));
    }
  };
  for (const sm of submodels) walk(sm.submodelElements ?? []);
  return n;
}

/** Element zu einem idShortPath („a.b[2].c“). */
export function elementAt(sm: Submodel, path: string): SubmodelElement | undefined {
  if (!path) return undefined;
  const tokens = path.match(/[^.[\]]+|\[\d+\]/g) ?? [];
  let list = sm.submodelElements ?? [];
  let current: SubmodelElement | undefined;
  for (const t of tokens) {
    if (t.startsWith('[')) current = list[Number(t.slice(1, -1))];
    else current = list.find((e) => e.idShort === t);
    if (!current) return undefined;
    list = childrenOf(current);
  }
  return current;
}

/** Elemente ohne semanticId. Kinder einer Liste mit semanticIdListElement zählen nicht. */
export function elementsWithoutSemanticId(submodels: Submodel[]): number {
  let n = 0;
  const walk = (list: SubmodelElement[], parent: SubmodelElement | null) => {
    for (const el of list) {
      const covered = parent?.modelType === 'SubmodelElementList' && !!parent.semanticIdListElement;
      if (!el.semanticId?.keys?.length && !covered) n++;
      walk(childrenOf(el), el);
    }
  };
  for (const sm of submodels) walk(sm.submodelElements ?? [], null);
  return n;
}

/** ValueOnly-Serialisierung nach IDTA Part 2. */
export function valueOnly(el: SubmodelElement): unknown {
  switch (el.modelType) {
    case 'Property':
      return el.value ?? null;
    case 'MultiLanguageProperty':
      return ((el.value as LangString[] | undefined) ?? []).map((l) => ({ [l.language]: l.text }));
    case 'Range':
      return { min: el.min ?? null, max: el.max ?? null };
    case 'File':
    case 'Blob':
      return { contentType: el.contentType ?? null, value: el.value ?? null };
    case 'SubmodelElementCollection': {
      const o: Record<string, unknown> = {};
      for (const c of childrenOf(el)) if (c.idShort) o[c.idShort] = valueOnly(c);
      return o;
    }
    case 'SubmodelElementList':
      return childrenOf(el).map(valueOnly);
    case 'Entity': {
      const statements: Record<string, unknown> = {};
      for (const c of childrenOf(el)) if (c.idShort) statements[c.idShort] = valueOnly(c);
      return { statements, entityType: el.entityType, globalAssetId: el.globalAssetId };
    }
    case 'ReferenceElement':
      return el.value ?? null;
    case 'RelationshipElement':
    case 'AnnotatedRelationshipElement':
      return { first: el.first, second: el.second };
    default:
      return null;
  }
}

export function submodelValueOnly(sm: Submodel): Record<string, unknown> {
  const o: Record<string, unknown> = {};
  for (const el of sm.submodelElements ?? []) if (el.idShort) o[el.idShort] = valueOnly(el);
  return o;
}

/** $metadata: das Element ohne Werte, Container ohne Kinder. */
export function metadataOf(el: SubmodelElement | Submodel): Record<string, unknown> {
  const { value: _v, submodelElements: _s, statements: _st, min: _min, max: _max, ...rest } = el as Record<string, unknown>;
  return rest;
}

/** $path: idShortPath des Elements und aller Nachfahren. */
export function pathsOf(el: SubmodelElement | Submodel, path: string): string[] {
  const out: string[] = path ? [path] : [];
  const isSm = !('modelType' in el) || el.modelType === 'Submodel';
  const list = isSm ? ((el as Submodel).submodelElements ?? []) : childrenOf(el as SubmodelElement);
  const parent = isSm ? null : (el as SubmodelElement);
  list.forEach((c, i) => out.push(...pathsOf(c, childPath(path, parent, c, i))));
  return out;
}

/** idShortPath des Elternteils: „a.b[2].c“ → „a.b[2]“, „a“ → „“. */
export function parentPath(path: string): string {
  return path.replace(/(\.[^.[\]]+|\[\d+\]|^[^.[\]]+)$/, '');
}

/** Schlüssel aller Vorfahren samt Teilmodell, zum Aufklappen bis zu einem Element. */
export function ancestorKeys(submodelId: string, path: string): string[] {
  const keys = [nodeKey(submodelId, '')];
  for (let p = parentPath(path); p; p = parentPath(p)) keys.push(nodeKey(submodelId, p));
  return keys;
}

/** Kinder eines Teilmodells (path leer) oder Containers, jeweils mit idShortPath. */
export function childrenWithPaths(sm: Submodel, path: string): { el: SubmodelElement; path: string }[] {
  const parent = path ? elementAt(sm, path) : null;
  const list = parent ? childrenOf(parent) : (sm.submodelElements ?? []);
  return list.map((el, i) => ({ el, path: childPath(path, parent ?? null, el, i) }));
}
