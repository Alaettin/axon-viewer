import { computed, ref, type Ref } from 'vue';
import { changedSections, countChanges, type ConfigDocument, type PresetValues, type ViewerConfig } from '@axon-viewer/shared';
import { createHttpClient } from '../api/httpClient';
import { createAdminApi, type UploadSlot } from '../api/viewerApi';
import type { AuthStore } from '../di/authStore';

const copy = (c: ViewerConfig): ViewerConfig => JSON.parse(JSON.stringify(c)) as ViewerConfig;

/**
 * Arbeitsstand des Backoffice: `base` ist die gespeicherte (live) Fassung, `draft` die Arbeitskopie.
 * Änderungen bleiben lokal, über alle Seiten hinweg, bis jemand speichert oder verwirft.
 */
export function createAdminStore(auth: AuthStore) {
  const api = createAdminApi(createHttpClient({ baseUrl: '', getToken: () => auth.getAccessToken(), onUnauthorized: () => auth.logout() }));

  const doc = ref<ConfigDocument | null>(null);
  const base = ref<ViewerConfig | null>(null) as Ref<ViewerConfig | null>;
  const draft = ref<ViewerConfig | null>(null) as Ref<ViewerConfig | null>;
  const loading = ref(false);
  const saving = ref(false);
  const error = ref<string | null>(null);

  const take = (d: ConfigDocument) => {
    doc.value = d;
    // Was zuletzt gespeichert wurde; ein alter, nie veröffentlichter Entwurf zählt nicht mehr
    base.value = copy(d.published ?? d.draft);
    draft.value = copy(base.value);
  };

  async function load() {
    loading.value = true;
    error.value = null;
    try {
      take(await api.getConfig());
    } catch (e) {
      error.value = (e as Error).message;
    } finally {
      loading.value = false;
    }
  }

  const changes = computed(() => (base.value && draft.value ? countChanges(base.value, draft.value) : 0));
  const sections = computed(() => new Set(base.value && draft.value ? changedSections(base.value, draft.value) : []));

  /** Speichert alles und macht es live. Gibt die Gründe zurück, wenn es nicht ging. */
  async function save(): Promise<string[] | null> {
    if (!draft.value) return null;
    saving.value = true;
    try {
      const sent = copy(draft.value);
      const saved = await api.save(sent);
      doc.value = saved;
      base.value = sent;
      return null;
    } catch (e) {
      const body = (e as { body?: { issues?: string[] } }).body;
      return body?.issues ?? [(e as Error).message];
    } finally {
      saving.value = false;
    }
  }

  function discard() {
    if (base.value) draft.value = copy(base.value);
  }

  /** Datei ablegen; in den Viewer kommt sie erst mit dem Speichern */
  async function upload(slot: UploadSlot, file: File) {
    const { name } = await api.upload(slot, file);
    if (draft.value) draft.value.branding[slot] = name;
  }

  function removeUpload(slot: UploadSlot) {
    if (draft.value) draft.value.branding[slot] = null;
  }

  /** Eigene Vorlagen sind Werkzeuge neben der Konfiguration und werden sofort gespeichert. */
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

  return { doc, base, draft, loading, saving, error, changes, sections, presets, api, load, save, discard, upload, removeUpload, savePreset, deletePreset };
}

export type AdminStore = ReturnType<typeof createAdminStore>;
