import { describe, expect, it } from 'vitest';
import { countable, formatCountable } from '../src/domain/countable';

describe('countable', () => {
  it('erkennt Zahl und Einheit', () => {
    expect(countable('24 V')).toEqual({ value: 24, decimals: 0, sep: ',', rest: ' V' });
    expect(countable('5,19')).toMatchObject({ value: 5.19, decimals: 2, sep: ',' });
    expect(countable('0.75 mm')).toMatchObject({ value: 0.75, decimals: 2, sep: '.', rest: ' mm' });
  });

  it('lässt Mehrdeutiges und Kennungen stehen', () => {
    expect(countable('1,234')).toBeNull();
    expect(countable('1.234,5')).toBeNull();
    expect(countable('IP20')).toBeNull();
    expect(countable('2026-02-20')).toBeNull();
    expect(countable('12345678901')).toBeNull();
  });

  it('formatiert Zwischenwerte im Stil des Originals und endet exakt', () => {
    const c = countable('5,19 kg')!;
    expect(formatCountable(c, 2.5)).toBe('2,50 kg');
    expect(formatCountable(c, c.value)).toBe('5,19 kg');
  });
});
