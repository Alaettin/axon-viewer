import { refId, submodelName, type HeaderSettings, type TileKind, type TileSettings } from '@axon-viewer/shared';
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

export { refId, submodelName };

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

/** Plätze im Kopf, die ihren Wert aus einem Teilmodell nehmen können */
export type SlotKey = 'line1' | 'line2' | 'title' | 'serial';
const SLOT_KEYS: readonly SlotKey[] = ['line1', 'line2', 'title', 'serial'];

/** Eine Fundstelle nennt das Teilmodell per semanticId oder idShort, wie findAasElement in headerModel.ts. */
const isNamed = (hint: SubmodelHint, s: string) => !!s && ((!!hint.semanticId && norm(s) === norm(hint.semanticId)) || norm(s) === norm(hint.name));

const SLOT_LABELS = { line1: 'Zeile 1', line2: 'Zeile 2', title: 'Titel', serial: 'Seriennummer' } as const;
const KPI_LABELS = { documents: 'Kennzahl Dokumente', co2: 'Kennzahl CO₂', protection: 'Kennzahl Schutzart', year: 'Kennzahl Baujahr' } as const;
/** Welche Spezialkachel eine eingebaute Kennzahl liefert (siehe buildStandardModel) */
const KPI_KIND: Record<keyof typeof KPI_LABELS, TileKind> = { documents: 'handover', co2: 'carbon', protection: 'technical', year: 'nameplate' };

/**
 * Wofür der Kopf dieses Teilmodell braucht, als Beschriftung fürs Aufrufprotokoll; leer: gar nicht.
 * Automatische Kopfwerte kommen aus dem Typenschild, eingebaute Kennzahlen aus ihrer Spezialkachel,
 * AAS-Fundstellen aus dem Teilmodell, das sie per semanticId oder idShort nennen.
 */
export function headerUses(hint: SubmodelHint, header: HeaderSettings): string[] {
  const uses: string[] = [];
  for (const key of SLOT_KEYS) {
    const slot = header[key];
    // Automatische Seriennummer ist die Item-ID und braucht kein Teilmodell
    if ((slot.mode === 'auto' && key !== 'serial' && hint.kind === 'nameplate') || (slot.mode === 'aas' && isNamed(hint, slot.submodel))) uses.push(SLOT_LABELS[key]);
  }
  for (const k of header.kpis) {
    if (k.source.type === 'aas') {
      if (isNamed(hint, k.source.submodel)) uses.push('Kennzahl aus der AAS');
    } else if (KPI_KIND[k.source.type] === hint.kind) uses.push(KPI_LABELS[k.source.type]);
  }
  return [...new Set(uses)];
}

/** Teilmodelle, die im Bedarfsmodus trotzdem sofort laden, weil der Kopf sie braucht. */
export function isHeaderSource(hint: SubmodelHint, header: HeaderSettings): boolean {
  return headerUses(hint, header).length > 0;
}

/**
 * Lädt noch etwas, woraus der Kopf seine Werte nimmt? Dann zeigt er Platzhalter statt der Ersatzwerte
 * (idShort der Schale, Item-ID), die sonst kurz aufblitzen und dann wechseln.
 */
export function headerPending(results: { hint: SubmodelHint; loading: boolean }[], header: HeaderSettings): boolean {
  return results.some((r) => r.loading && isHeaderSource(r.hint, header));
}

/**
 * Plätze mit AAS-Fundstelle, deren Teilmodell noch lädt. Sie bleiben leer, statt erst den Wert der
 * eingebauten Regel zu zeigen und dann zu wechseln. Ohne genanntes Teilmodell zählen die Kopfquellen.
 */
export function waitingSlots(results: { hint: SubmodelHint; loading: boolean }[], header: HeaderSettings): ReadonlySet<SlotKey> {
  return new Set(
    SLOT_KEYS.filter((key) => {
      const slot = header[key];
      if (slot.mode !== 'aas') return false;
      return results.some((r) => r.loading && (slot.submodel.trim() ? isNamed(r.hint, slot.submodel) : isHeaderSource(r.hint, header)));
    }),
  );
}
