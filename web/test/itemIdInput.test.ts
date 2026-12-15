import { describe, expect, it } from 'vitest';
import { itemIdFromInput } from '../src/domain/itemIdInput';

describe('itemIdFromInput', () => {
  it('nimmt die nackte ID', () => {
    expect(itemIdFromInput('  VNDP77EV202504291 ')).toBe('VNDP77EV202504291');
  });
  it('liest einen alten Viewer-Link', () => {
    expect(itemIdFromInput('https://viewer-rc.test.dti.neoception.dev/VNDP77EV202504291')).toBe('VNDP77EV202504291');
  });
  it('liest einen Link auf die Experten-Ansicht', () => {
    expect(itemIdFromInput('http://localhost:5290/VNDP77EV202504291/experte')).toBe('VNDP77EV202504291');
  });
  it('liest eine AAS-Kennung mit itemId', () => {
    expect(itemIdFromInput('https://pefu.de/aas?itemId=181363')).toBe('181363');
  });
  it('lehnt Leeres und Pfade ab', () => {
    expect(itemIdFromInput('   ')).toBeNull();
    expect(itemIdFromInput('a/b')).toBeNull();
  });
});
