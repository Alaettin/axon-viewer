import type { Reference, SubmodelElement } from './aasTypes';

/** Reine Helfer zum AAS-Metamodell, die Viewer und Server gemeinsam nutzen. */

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

/** Name aus der Teilmodell-ID: Axon-Schema …/sm/<Name>?itemId=…, sonst letzter Pfad- oder URN-Teil. */
export function submodelName(id: string): string {
  const axon = /\/sm\/([^/?#]+)\/?(?:[?#]|$)/.exec(id);
  if (axon) return decodeURIComponent(axon[1]!);
  const bare = id.replace(/[?#].*$/, '').replace(/\/+$/, '');
  const last = bare.split(/[/:]/).filter(Boolean).at(-1);
  return last ? decodeURIComponent(last) : id;
}

/** Teilmodell-ID aus einer Referenz der Schale. */
export function refId(ref: Reference): string | undefined {
  return ref.keys?.find((k) => k.type === 'Submodel')?.value ?? ref.keys?.[0]?.value;
}

/**
 * Ob eine Antwort von Axon Core „dieses Produkt gibt es nicht“ bedeutet.
 * Axon Core meldet eine unbekannte Item-ID nicht mit 404, sondern mit 503, wenn kein Konnektor
 * das Produkt kennt: {"Code":100,"Arguments":{"connector_demo":"NotFound: Product not found.", …}}.
 * Ein echter Ausfall bleibt ein Fehler.
 */
export function isNotFoundResponse(status: number, body: unknown): boolean {
  if (status === 404 || status === 400) return true;
  if (status !== 503) return false;
  const args = (body as { Arguments?: Record<string, unknown> } | null)?.Arguments;
  const values = args ? Object.values(args) : [];
  return values.length > 0 && values.every((v) => typeof v === 'string' && /^NotFound\b/i.test(v));
}
