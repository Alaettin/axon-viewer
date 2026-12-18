import { exampleAsset } from '../domain/exampleAsset';

/**
 * Daten für Vorschauen und Auswahllisten im Backoffice: immer das fiktive Beispielprodukt,
 * in dem jedes Feld gefüllt ist. Das Backoffice ruft dafür nie den AAS-Server auf.
 */
export function usePreviewAsset() {
  const example = exampleAsset(typeof window === 'undefined' ? 'http://localhost' : window.location.origin);
  return { shell: example.shell, submodels: example.submodels, itemId: example.itemId, thumbnailUrl: example.thumbnailUrl };
}
