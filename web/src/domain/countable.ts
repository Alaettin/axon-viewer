/**
 * Zahl am Anfang eines angezeigten Werts, damit sie hochlaufen kann: „24 V“, „5,19“, „0.75 mm“.
 * Mehrdeutiges (1,234 oder 1.234,5) zählt nicht; dann bleibt der Text, wie er ist.
 */
export interface Countable {
  value: number;
  decimals: number;
  /** Dezimaltrennzeichen wie im Text */
  sep: '.' | ',';
  rest: string;
}

export function countable(text: string): Countable | null {
  const m = /^(-?\d+)(?:([.,])(\d+))?(?![\d.,\-/:])(.*)$/s.exec(text.trim());
  if (!m) return null;
  const [, int, sep, frac, rest] = m;
  if (sep && frac!.length === 3) return null; // Tausendertrennung oder Dezimalstellen? Nicht raten.
  if (int!.replace('-', '').length > 9) return null;
  const decimals = frac?.length ?? 0;
  return { value: Number(`${int}.${frac ?? 0}`), decimals, sep: (sep as '.' | ',') ?? ',', rest: rest ?? '' };
}

export function formatCountable(c: Countable, n: number): string {
  const s = n.toFixed(c.decimals);
  return (c.sep === ',' ? s.replace('.', ',') : s) + c.rest;
}
