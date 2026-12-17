import { computed, onScopeDispose, ref, watch, type Ref } from 'vue';
import { useQuery } from '@tanstack/vue-query';
import type { AasApi } from '../api/aasApi';

/**
 * Bild aus einem Teilmodell (z. B. Firmenlogo) über den AAS-Client laden, damit es im Aufrufprotokoll steht.
 * Adressen außerhalb des Servers bleiben, wie sie sind; solange das Bild lädt oder fehlt, ist das Ergebnis leer.
 */
export function useAasImage(api: Ref<AasApi | null>, src: Ref<string | undefined>, reason: string) {
  const own = computed(() => !!api.value && !!src.value && src.value.startsWith(`${api.value.baseUrl}/`));
  const query = useQuery({
    queryKey: computed(() => ['aas-image', src.value]),
    queryFn: ({ signal }) => api.value!.image(src.value!, reason, signal),
    enabled: own,
    retry: false,
  });

  const objectUrl = ref<string>();
  const release = () => {
    if (objectUrl.value) URL.revokeObjectURL(objectUrl.value);
    objectUrl.value = undefined;
  };
  watch(
    () => query.data.value,
    (blob) => {
      release();
      if (blob) objectUrl.value = URL.createObjectURL(blob);
    },
    { immediate: true },
  );
  onScopeDispose(release);

  return computed(() => (own.value ? objectUrl.value : src.value));
}
