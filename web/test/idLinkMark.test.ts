import { describe, expect, it } from 'vitest';
import { create } from 'qrcode';
import { BEVEL, FRAME, QUIET, idLinkMarkParts, isFilledCorner, type ModuleMatrix } from '../src/domain/idLinkMark';

const LINK = 'https://viewer-rc.test.dti.neoception.dev/at/VNDP77EV202504291';

describe('ID-Link-Rahmen', () => {
  it('füllt die Ecke bei einem Exemplar und lässt sie bei einem Typ leer', () => {
    const m = create(LINK, { errorCorrectionLevel: 'M' }).modules;
    expect(idLinkMarkParts(m, 'Instance').cornerPath).not.toBeNull();
    expect(idLinkMarkParts(m, 'Type').cornerPath).toBeNull();
  });

  it('zeichnet unbekannte oder fehlende assetKind wie ein Exemplar', () => {
    expect(isFilledCorner(undefined)).toBe(true);
    expect(isFilledCorner('NotApplicable')).toBe(true);
    expect(isFilledCorner('Type')).toBe(false);
  });

  it('übernimmt jedes dunkle Modul genau einmal', () => {
    const m = create(LINK, { errorCorrectionLevel: 'M' }).modules;
    let dark = 0;
    for (let r = 0; r < m.size; r++) for (let c = 0; c < m.size; c++) if (m.get(r, c)) dark++;
    const parts = idLinkMarkParts(m, 'Instance');
    expect(parts.dark).toBe(dark);
    expect(parts.units).toBe(m.size + 2 * (QUIET + FRAME));
  });

  it('fasst Läufe zusammen und versetzt um Rahmen und Ruhezone', () => {
    const fake: ModuleMatrix = { size: 3, get: (r, c) => r === 1 && c < 2 };
    const off = QUIET + FRAME;
    expect(idLinkMarkParts(fake, 'Type').modulesPath).toBe(`M${off} ${1 + off}h2v1h-2z`);
  });

  it('lässt die Abschrägung vor dem Code enden', () => {
    // Innenkante der Schräge: x + y = 2U - BEVEL - FRAME·√2; Codeecke unten rechts: 2U - 2(QUIET + FRAME)
    expect(BEVEL + FRAME * Math.SQRT2).toBeLessThan(2 * (QUIET + FRAME));
  });
});
