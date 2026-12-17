import { KNOWN_TILE_SEMANTICS, type TileKind } from '@axon-viewer/shared';
import type { StandardModel } from './standardModel';
import type { SubmodelHint } from './submodelHint';

/** Reihenfolge der Spezialkacheln; danach alle übrigen Teilmodelle in der Reihenfolge der Schale. */
export const KIND_ORDER: TileKind[] = ['nameplate', 'technical', 'handover', 'carbon'];

export interface TileSource {
  id: string;
  hint: SubmodelHint;
  loaded: boolean;
  loading: boolean;
  error?: Error;
}

export interface TileEntry {
  id: string;
  /** Spezialkachel mit fertigem Modell */
  special: TileKind | null;
  /** erwartete Art vor dem Laden (aus der Schale), sonst die tatsächliche */
  kind: TileKind | null;
  state: 'idle' | 'loading' | 'error' | 'ready';
  error?: string;
  /** Baumkachel: fertiger Baum, sobald geladen */
  other?: StandardModel['others'][number];
  /** Name aus der Teilmodell-ID, solange es nicht geladen ist */
  name: string;
  /** semanticId aus der Schale; fehlt sie, die neueste bekannte Fassung der erwarteten Art (für das Symbol) */
  semanticId: string;
}

function specialOf(model: StandardModel | null, id: string): TileKind | null {
  if (!model) return null;
  if (model.nameplate?.submodelId === id) return 'nameplate';
  if (model.technical?.submodelId === id) return 'technical';
  if (model.documents?.submodelId === id) return 'handover';
  if (model.carbon?.submodelId === id) return 'carbon';
  return null;
}

/**
 * Eine Kachel je Teilmodell der Schale, geladen oder nicht. Geladene Teilmodelle ohne Spezialmodell
 * (zweites Typenschild, CO₂ ohne Werte) werden Baumkacheln.
 */
export function buildTileList(sources: TileSource[], model: StandardModel | null): TileEntry[] {
  const entries = sources.map((s, i) => {
    const special = s.loaded ? specialOf(model, s.id) : null;
    const kind = s.loaded ? special : s.hint.kind;
    const entry: TileEntry = {
      id: s.id,
      special,
      kind,
      name: s.hint.name,
      semanticId: s.hint.semanticId || (kind ? KNOWN_TILE_SEMANTICS[kind][0].id : ''),
      state: s.loaded ? 'ready' : s.error ? 'error' : s.loading ? 'loading' : 'idle',
      error: s.error?.message,
      other: s.loaded && !special ? model?.others.find((o) => o.submodelId === s.id) : undefined,
    };
    return { entry, order: kind ? KIND_ORDER.indexOf(kind) : KIND_ORDER.length + i };
  });
  // Erwartete Spezialkacheln nur einmal je Art vorne, weitere wie Baumkacheln einsortieren
  const seen = new Set<TileKind>();
  for (const e of entries) {
    if (!e.entry.kind) continue;
    if (seen.has(e.entry.kind)) e.order = KIND_ORDER.length + sources.findIndex((s) => s.id === e.entry.id);
    else seen.add(e.entry.kind);
  }
  return entries.sort((a, b) => a.order - b.order).map((e) => e.entry);
}

/** „HandoverDocumentation“ → „Handover Documentation“, „US11381_Units“ → „US11381 Units“ */
export function humanize(name: string): string {
  return name.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').trim();
}
