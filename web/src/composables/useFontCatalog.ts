import { ref } from 'vue';
import { FONTS, FONT_WEIGHTS, SYSTEM_FONTS } from '@axon-viewer/shared';
import type { FontInfo } from '../api/viewerApi';
import { useAdminStore } from '../di/inject';

const fonts = ref<FontInfo[]>(FONTS.map((family) => ({ family, category: SYSTEM_FONTS.includes(family) ? 'System' : 'Sans Serif', weights: [...FONT_WEIGHTS] })));
const complete = ref(false);
let loading: Promise<void> | null = null;

/** Liste aller Google-Schriften über den Dienst; bis sie da ist (oder ohne Netz) die feste Auswahl. */
export function useFontCatalog() {
  const admin = useAdminStore();
  if (!loading) {
    loading = admin.api
      .fonts()
      .then((r) => {
        // Systemschriften bleiben wählbar, auch wenn Google sie nicht führt
        const system = SYSTEM_FONTS.map((family) => ({ family, category: 'System', weights: [...FONT_WEIGHTS] }));
        fonts.value = [...system, ...r.fonts.filter((f) => !SYSTEM_FONTS.includes(f.family))];
        complete.value = r.complete;
      })
      .catch(() => {
        loading = null; // beim nächsten Öffnen erneut versuchen
      });
  }
  const weightsOf = (family: string): string[] => fonts.value.find((f) => f.family === family)?.weights ?? [...FONT_WEIGHTS];
  return { fonts, complete, weightsOf };
}
