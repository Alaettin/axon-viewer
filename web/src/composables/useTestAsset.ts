import { computed, onBeforeUnmount, ref, shallowRef } from 'vue';
import { createAasApi } from '../api/aasApi';
import type { AssetAdministrationShell, Submodel } from '../domain/aasTypes';
import { useAdminStore } from '../di/inject';

/** Lädt das Test-Asset von der Seite AAS-Server, damit das Backoffice echte Werte zur Auswahl zeigt. */
export function useTestAsset() {
  const admin = useAdminStore();
  const server = computed(() => admin.draft.value!.server);
  const shell = shallowRef<AssetAdministrationShell | null>(null);
  const submodels = shallowRef<Submodel[]>([]);
  const loading = ref(false);
  const error = ref<string | null>(null);
  const loadedFor = ref<string | null>(null);
  /** Produktbild als Objekt-URL, wie im Viewer */
  const thumbnailUrl = ref<string>();
  const dropThumbnail = () => {
    if (thumbnailUrl.value) URL.revokeObjectURL(thumbnailUrl.value);
    thumbnailUrl.value = undefined;
  };
  onBeforeUnmount(dropThumbnail);

  async function load() {
    const s = server.value;
    if (!s.baseUrl || !s.testItemId) {
      error.value = 'missing';
      return;
    }
    loading.value = true;
    error.value = null;
    try {
      const api = createAasApi(s);
      const loadedShell = (await api.shell(s.testItemId)).data;
      const ids = (loadedShell.submodels ?? []).map((r) => r.keys?.find((k) => k.type === 'Submodel')?.value ?? r.keys?.[0]?.value).filter((id): id is string => !!id);
      const [settled, thumb] = await Promise.all([
        Promise.allSettled(ids.map((id) => api.submodel(id, undefined, 'Backoffice-Testasset'))),
        api.thumbnail(s.testItemId).catch(() => null),
      ]);
      dropThumbnail();
      if (thumb) thumbnailUrl.value = URL.createObjectURL(thumb);
      shell.value = loadedShell;
      submodels.value = settled.flatMap((r) => (r.status === 'fulfilled' ? [r.value.data] : []));
      loadedFor.value = s.testItemId;
    } catch (e) {
      error.value = (e as Error).message;
    } finally {
      loading.value = false;
    }
  }

  return { shell, submodels, thumbnailUrl, loading, error, loadedFor, load, testItemId: computed(() => server.value.testItemId) };
}
