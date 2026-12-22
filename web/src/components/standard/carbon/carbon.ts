import type { CarbonPart } from '../../../domain/standardModel';

type Stage = 'production' | 'transport' | 'installation' | 'use' | 'endOfLife' | 'beyond';

/** Phasenkürzel einzeln: ein Bereich in einem Eintrag („A1-A3“) zählt wie A1, A2, A3 */
function codesOf(p: CarbonPart): string[] {
  return p.phases.flatMap((x) => {
    const c = x.trim().toUpperCase();
    const m = /^([A-D])(\d)\s*[-\u2013]\s*\1(\d)$/.exec(c);
    const from = Number(m?.[2]);
    const to = Number(m?.[3]);
    return m && from < to ? Array.from({ length: to - from + 1 }, (_, i) => `${m[1]}${from + i}`) : [c];
  });
}

/** Lebensphase nach EN 15804 aus den Phasenkürzeln (A1 … D); gemischte Teile bleiben ohne Namen */
export function stageOf(p: CarbonPart): Stage | undefined {
  const codes = codesOf(p);
  if (!codes.length) return p.kind === 'tcf' ? 'transport' : 'production';
  const stage = (c: string): Stage | undefined =>
    /^A[1-3]$/.test(c) ? 'production' : c === 'A4' ? 'transport' : c === 'A5' ? 'installation' : /^B\d?$/.test(c) ? 'use' : /^C\d?$/.test(c) ? 'endOfLife' : c === 'D' ? 'beyond' : undefined;
  const all = new Set(codes.map(stage));
  return all.size === 1 ? [...all][0] : undefined;
}

/** „A1 bis A3“ statt „A1, A2, A3“, sobald die Kürzel lückenlos aufeinander folgen */
export function phaseRange(p: CarbonPart, to: string): string {
  const c = codesOf(p);
  if (c.length > 2) {
    const m = c.map((x) => /^([A-D])(\d)$/.exec(x));
    if (m.every((x) => x && x[1] === m[0]![1]) && m.every((x, i) => Number(x![2]) === Number(m[0]![2]) + i)) return `${c[0]} ${to} ${c[c.length - 1]}`;
  }
  return c.join(', ');
}

/** Farben der Teile: Primär, Hero, dann aufgehellt */
export const PART_COLORS = ['var(--av-primary)', 'var(--av-hero)', 'color-mix(in srgb, var(--av-primary) 45%, #fff)', 'color-mix(in srgb, var(--av-hero) 45%, #fff)'];
export const partColor = (i: number) => PART_COLORS[i % PART_COLORS.length]!;
