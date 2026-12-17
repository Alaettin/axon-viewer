import { describe, expect, it } from 'vitest';
import { base64Url } from '@axon-viewer/shared';
import { decodePath } from '../src/stores/callLog';

describe('decodePath', () => {
  const id = 'https://viewer-rc.test.dti.neoception.dev/at/sm/Nameplate?itemId=VNDP77EV202504291';

  it('macht Teilmodell-IDs und Elementpfade lesbar', () => {
    expect(decodePath(`/submodels/${base64Url(id)}/submodel-elements/${encodeURIComponent('Markings[0].MarkingName')}`)).toBe(
      `/submodels/{${id}}/submodel-elements/Markings[0].MarkingName`,
    );
  });

  it('dekodiert Parameter und lässt gewöhnliche Pfade in Ruhe', () => {
    expect(decodePath(`/serialization?aasIds=${base64Url(id)}`)).toBe(`/serialization?aasIds={${id}}`);
    expect(decodePath('/description')).toBe('/description');
  });
});
