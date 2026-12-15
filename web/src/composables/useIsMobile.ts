import { computed } from 'vue';
import { useDisplay } from 'vuetify';

/** Unter dieser Breite gelten die Mobil-Boards des Artefakts. */
export const MOBILE_MAX = 759;

export function useIsMobile() {
  const { width } = useDisplay();
  return computed(() => width.value <= MOBILE_MAX);
}
