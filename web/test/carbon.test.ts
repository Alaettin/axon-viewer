import { describe, expect, it } from 'vitest';
import { phaseRange, stageOf } from '../src/components/standard/carbon/carbon';
import type { CarbonPart } from '../src/domain/standardModel';

const part = (...phases: string[]): CarbonPart => ({ kind: 'pcf', phases, value: 1, label: '1' });

describe('CO₂-Phasen', () => {
  it('ein Bereich in einem Eintrag zählt wie die einzelnen Kürzel', () => {
    expect(stageOf(part('A1-A3'))).toBe('production');
    expect(stageOf(part('a1 - a3'))).toBe('production');
    expect(phaseRange(part('A1-A3'), 'bis')).toBe('A1 bis A3');
    expect(phaseRange(part('A1', 'A2', 'A3'), 'bis')).toBe('A1 bis A3');
  });

  it('gemischte Bereiche und unbekannte Texte bleiben ohne Namen', () => {
    expect(stageOf(part('A1-A4'))).toBeUndefined();
    expect(stageOf(part('A3-A1'))).toBeUndefined();
    expect(phaseRange(part('cradle-to-gate'), 'bis')).toBe('CRADLE-TO-GATE');
    expect(stageOf(part('A4'))).toBe('transport');
  });
});
