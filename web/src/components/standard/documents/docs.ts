import type { DocumentItem } from '../../../domain/standardModel';

export interface DocEntry {
  d: DocumentItem;
  /** Position im Teilmodell, stabiler Schlüssel */
  i: number;
}

export const classKey = (d: DocumentItem) => d.className ?? d.classId ?? '';

/** Klassen in Reihenfolge der VDI-2770-Kennung, ohne Klasse zuletzt */
export function classesOf(items: DocumentItem[], other: string) {
  const seen = new Map<string, { key: string; id?: string; name: string; entries: DocEntry[] }>();
  items.forEach((d, i) => {
    const key = classKey(d);
    const c = seen.get(key) ?? { key, id: d.classId, name: d.className ?? d.classId ?? other, entries: [] };
    c.entries.push({ d, i });
    seen.set(key, c);
  });
  return [...seen.values()].sort((a, b) => (a.key ? 0 : 1) - (b.key ? 0 : 1) || (a.id ?? a.name).localeCompare(b.id ?? b.name));
}

export const languagesOf = (d: DocumentItem) => (d.files?.length ? d.files.map((f) => f.language) : d.languages ? d.languages.split(' · ') : []);
