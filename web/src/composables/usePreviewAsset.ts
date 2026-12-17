import { computed, ref } from 'vue';
import { exampleAsset } from '../domain/exampleAsset';
import { useTestAsset } from './useTestAsset';

export type PreviewSource = 'test' | 'example';

/**
 * Daten für die Vorschauen im Backoffice: das Test-Asset von der Seite AAS-Server oder das Beispiel,
 * in dem jedes Feld gefüllt ist. Ohne geladenes Test-Asset zeigt die Vorschau das Beispiel.
 */
export function usePreviewAsset() {
  const test = useTestAsset();
  const example = exampleAsset(typeof window === 'undefined' ? 'http://localhost' : window.location.origin);
  const source = ref<PreviewSource>('example');
  const effective = computed<PreviewSource>(() => (source.value === 'test' && test.shell.value ? 'test' : 'example'));
  const shell = computed(() => (effective.value === 'test' ? test.shell.value! : example.shell));
  const submodels = computed(() => (effective.value === 'test' ? test.submodels.value : example.submodels));
  const itemId = computed(() => (effective.value === 'test' ? (test.loadedFor.value ?? '') : example.itemId));
  const thumbnailUrl = computed(() => (effective.value === 'test' ? test.thumbnailUrl.value : example.thumbnailUrl));
  /** Test-Asset gewählt: erst laden, dann umschalten */
  async function useSource(s: PreviewSource) {
    source.value = s;
    if (s === 'test' && !test.shell.value && !test.loading.value) await test.load();
  }
  return { test, source, effective, shell, submodels, itemId, thumbnailUrl, useSource };
}
