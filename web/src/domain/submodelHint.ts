import type { HeaderSettings, TileKind, TileSettings } from '@axon-viewer/shared';
import type { Reference } from './aasTypes';

/** Was sich über ein Teilmodell sagen lässt, bevor es geladen ist: aus der Referenz in der Schale. */
export interface SubmodelHint {
  id: string;
  /** lesbarer Name aus der Kennung, z. B. „Nameplate“ aus …/sm/Nameplate?itemId=… */
  name: string;
  /** referredSemanticId der Referenz, sofern die Schale sie mitliefert (Axon Core tut das) */
  semanticId: string;
  /** Spezialkachel, sofern erkennbar */
  kind: TileKind | null;
}

export const TILE_KINDS: TileKind[] = ['nameplate', 'technical', 'handover', 'carbon'];

/** Rückfall ohne referredSemanticId: übliche idShorts der IDTA-Vorlagen */
const NAME_KINDS: Record<TileKind, RegExp> = {
  nameplate: /^(digital)?nameplate$/i,
  handover: /^handover_?documentation$/i,
  technical: /^technical_?data$/i,
  carbon: /^carbon_?footprint$/i,
};

const norm = (s: string) => s.trim().toLowerCase().replace(/\/+$/, '');

/** Name aus der Teilmodell-ID: Axon-Schema …/sm/<Name>?itemId=…, sonst letzter Pfad- oder URN-Teil. */
export function submodelName(id: string): string {
  const axon = /\/sm\/([^/?#]+)\/?(?:[?#]|$)/.exec(id);
  if (axon) return decodeURIComponent(axon[1]!);
  const bare = id.replace(/[?#].*$/, '').replace(/\/+$/, '');
  const last = bare.split(/[/:]/).filter(Boolean).at(-1);
  return last ? decodeURIComponent(last) : id;
}

export function refId(ref: Reference): string | undefined {
  return ref.keys?.find((k) => k.type === 'Submodel')?.value ?? ref.keys?.[0]?.value;
}

export function hintFor(ref: Reference, tiles: TileSettings): SubmodelHint | null {
  const id = refId(ref);
  if (!id) return null;
  const semanticId = ref.referredSemanticId?.keys?.[0]?.value ?? '';
  const name = submodelName(id);
  let kind: TileKind | null = null;
  if (semanticId) kind = TILE_KINDS.find((k) => tiles[k].some((s) => norm(s) === norm(semanticId))) ?? null;
  // Ohne semanticId hilft nur der Name; mit semanticId gilt sie allein (abgeschaltete Fassung bleibt abgeschaltet)
  else kind = TILE_KINDS.find((k) => tiles[k].length > 0 && NAME_KINDS[k].test(name)) ?? null;
  return { id, name, semanticId, kind };
}

/** Teilmodelle (semanticId oder idShort), aus denen Kopfwerte oder Kennzahlen gelesen werden. */
export function headerSemanticIds(header: HeaderSettings): string[] {
  const out: string[] = [];
  for (const slot of [header.line1, header.line2, header.title, header.serial]) if (slot.mode === 'aas' && slot.submodel) out.push(slot.submodel);
  for (const k of header.kpis) if (k.source.type === 'aas' && k.source.submodel) out.push(k.source.submodel);
  return out;
}

/**
 * Teilmodelle, die im Bedarfsmodus trotzdem sofort laden: Spezialkacheln (liefern Kopf und Kennzahlen)
 * und alles, worauf ein AAS-Kopfwert zeigt.
 */
export function isHeaderSource(hint: SubmodelHint, header: HeaderSettings): boolean {
  if (hint.kind) return true;
  // Die Fundstelle nennt das Teilmodell per semanticId oder idShort, wie findAasElement in headerModel.ts
  return headerSemanticIds(header).some((s) => (!!hint.semanticId && norm(s) === norm(hint.semanticId)) || norm(s) === norm(hint.name));
}
