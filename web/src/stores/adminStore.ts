import { computed, ref, watch, type Ref } from 'vue';
import { hasUnpublishedChanges, type ConfigDocument, type PresetValues, type ViewerConfig } from '@axon-viewer/shared';
import { createHttpClient } from '../api/httpClient';
import { createAdminApi, type UploadSlot } from '../api/viewerApi';
import type { AuthStore } from '../di/authStore';

/**
 * Arbeitsstand des Backoffice: der Entwurf zum Bearbeiten, Speichern verzögert nach jeder
 * Änderung, Veröffentlichen auf Knopfdruck.
 */
export function createAdminStore(auth: AuthStore) {
  const api = createAdminApi(createHttpClient({ baseUrl: '', getToken: () => auth.getAccessToken(), onUnauthorized: () => auth.logout() }));

  const doc = ref<ConfigDocument | null>(null);
  const draft = ref<ViewerConfig | null>(null) as Ref<ViewerConfig | null>;
  const loading = ref(false);
  const saving = ref(false);
  const publishing = ref(false);
  const error = ref<string | null>(null);
  let saveTimer: ReturnType<typeof setTimeout> | undefined;

  const takeServer = (d: ConfigDocument) => {
    doc.value = d;
    draft.value = structuredClone(d.draft);
  };

  async function load() {
    loading.value = true;
    error.value = null;
    try {
      takeServer(await api.getConfig());
    } catch (e) {
      error.value = (e as Error).message;
    } finally {
      loading.value = false;
    }
  }

  async function saveNow() {
    clearTimeout(saveTimer);
    if (!draft.value) return;
    saving.value = true;
    try {
      const saved = await api.saveDraft(draft.value);
      // Nur den Speicherstand übernehmen; Eingaben, die während des Speicherns kamen, bleiben stehen
      doc.value = saved;
      error.value = null;
    } catch (e) {
      error.value = (e as Error).message;
    } finally {
      saving.value = false;
    }
  }

  watch(
    draft,
    () => {
      // Nichts tun, wenn der Entwurf dem gespeicherten Stand gleicht (z. B. gerade geladen)
      if (!draft.value || JSON.stringify(draft.value) === JSON.stringify(doc.value?.draft)) return;
      clearTimeout(saveTimer);
      saveTimer = setTimeout(saveNow, 400);
    },
    { deep: true },
  );

  async function publish(): Promise<string[] | null> {
    await saveNow();
    publishing.value = true;
    try {
      takeServer(await api.publish());
      return null;
    } catch (e) {
      const body = (e as { body?: { issues?: string[] } }).body;
      return body?.issues ?? [(e as Error).message];
    } finally {
      publishing.value = false;
    }
  }

  async function upload(slot: UploadSlot, file: File) {
    await saveNow();
    const saved = await api.upload(slot, file);
    doc.value = saved;
    if (draft.value) draft.value.branding[slot] = saved.draft.branding[slot];
  }

  async function removeUpload(slot: UploadSlot) {
    await saveNow();
    const saved = await api.removeUpload(slot);
    doc.value = saved;
    if (draft.value) draft.value.branding[slot] = null;
  }

  /** Eigene Vorlagen liegen neben Entwurf und Veröffentlichung; der Entwurf bleibt unberührt. */
  async function savePreset(name: string, values: PresetValues) {
    const saved = await api.savePreset(name, values);
    if (doc.value) doc.value = { ...doc.value, presets: saved.presets };
    return saved.presets.find((p) => p.name.toLowerCase() === name.trim().toLowerCase()) ?? null;
  }

  async function deletePreset(id: string) {
    const saved = await api.deletePreset(id);
    if (doc.value) doc.value = { ...doc.value, presets: saved.presets };
  }

  const presets = computed(() => doc.value?.presets ?? []);

  const unpublished = computed(() => {
    if (!doc.value || !draft.value) return false;
    return hasUnpublishedChanges({ ...doc.value, draft: draft.value });
  });

  return { doc, draft, loading, saving, publishing, error, unpublished, presets, api, load, saveNow, publish, upload, removeUpload, savePreset, deletePreset };
}

export type AdminStore = ReturnType<typeof createAdminStore>;
