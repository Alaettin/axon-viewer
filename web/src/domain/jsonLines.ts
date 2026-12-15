/** Zerlegt eingerücktes JSON in Zeilen mit Schlüssel und Wert, für die Färbung im Rohdaten-Feld. */
export interface JsonLine {
  indent: string;
  key: string;
  value: string;
  /** Zeichenkette (weiß) oder anderes (grau) */
  isString: boolean;
}

export const MAX_JSON_LINES = 4000;

export function jsonLines(data: unknown): { lines: JsonLine[]; truncated: number } {
  const text = JSON.stringify(data, null, 2) ?? 'null';
  const all = text.split('\n');
  const lines = all.slice(0, MAX_JSON_LINES).map((ln) => {
    const m = ln.match(/^(\s*)("(?:[^"\\]|\\.)*"):\s?(.*)$/);
    if (m) return { indent: m[1]!, key: `${m[2]}: `, value: m[3]!, isString: m[3]!.startsWith('"') };
    const indent = ln.match(/^\s*/)![0];
    const value = ln.slice(indent.length);
    return { indent, key: '', value, isString: value.startsWith('"') };
  });
  return { lines, truncated: Math.max(0, all.length - MAX_JSON_LINES) };
}

export function formatBytes(n: number, locale: string): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toLocaleString(locale, { maximumFractionDigits: 1 })} KB`;
  return `${(n / 1024 / 1024).toLocaleString(locale, { maximumFractionDigits: 1 })} MB`;
}
