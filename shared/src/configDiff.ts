import type { ViewerConfig } from './config';

/** Abgeleitete Felder, die keine eigene Änderung sind (die Vorlage folgt aus den Farbwerten). */
const IGNORED = new Set(['branding.preset']);

const isPlain = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
/** Ein Sprachpaar { de, en } gilt als ein Wert */
const isPair = (v: unknown) => isPlain(v) && Object.keys(v).sort().join() === 'de,en';
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function count(a: unknown, b: unknown, path: string): number {
  if (IGNORED.has(path)) return 0;
  if (Array.isArray(a) && Array.isArray(b)) {
    // Einträge vergleichen, nicht Positionen: Entfernen in der Mitte zählt 1, nicht jede verschobene Zeile
    const rest = b.map((x) => JSON.stringify(x));
    let removed = 0;
    for (const x of a) {
      const i = rest.indexOf(JSON.stringify(x));
      if (i < 0) removed++;
      else rest.splice(i, 1);
    }
    const n = Math.max(removed, rest.length);
    // Nur umsortiert: eine Änderung
    return n === 0 && !same(a, b) ? 1 : n;
  }
  if (isPlain(a) && isPlain(b) && !isPair(a) && !isPair(b)) {
    let n = 0;
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) n += count(a[k], b[k], path ? `${path}.${k}` : k);
    return n;
  }
  return same(a, b) ? 0 : 1;
}

/** Zahl der ungespeicherten Änderungen zwischen gespeicherter Fassung und Arbeitsstand. */
export function countChanges(base: ViewerConfig, next: ViewerConfig): number {
  return count(base, next, '');
}

/** Oberste Bereiche der Konfiguration mit Änderungen, etwa für Hinweise in der Navigation. */
export function changedSections(base: ViewerConfig, next: ViewerConfig): (keyof ViewerConfig)[] {
  return (Object.keys(next) as (keyof ViewerConfig)[]).filter((k) => count(base[k], next[k], k) > 0);
}
