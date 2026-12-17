import { computed, ref, type Ref } from 'vue';
import type { LayoutKind, ViewSettings } from '@axon-viewer/shared';

const KEY = 'av-layout';

function stored(): LayoutKind | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'tiles' || v === 'list' ? v : null;
  } catch {
    return null;
  }
}

/**
 * Darstellung der Teilmodelle: Vorgabe aus dem Backoffice, Wahl des Besuchers gemerkt,
 * solange das Backoffice die gewählte Darstellung anbietet.
 */
export function useLayout(config: Ref<{ views: ViewSettings }>) {
  const choice = ref<LayoutKind | null>(stored());
  const offered = computed(() => (['tiles', 'list'] as const).filter((k) => config.value.views.layouts[k]));
  const layout = computed<LayoutKind>(() => (choice.value && offered.value.includes(choice.value) ? choice.value : config.value.views.layouts.default));
  function setLayout(k: LayoutKind) {
    choice.value = k;
    try {
      localStorage.setItem(KEY, k);
    } catch {
      /* privater Modus: Wahl gilt nur für diese Seite */
    }
  }
  return { layout, offered, setLayout };
}
