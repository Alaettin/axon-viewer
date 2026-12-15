import { ref, type Ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { AasApi } from '../api/aasApi';
import { notify } from './useNotify';

/** Unterlagen als AASX laden und die Asset-ID kopieren. */
export function useAssetActions(api: Ref<AasApi | null>, itemId: Ref<string>) {
  const { t } = useI18n();
  const downloading = ref(false);

  async function downloadAasx() {
    if (!api.value || downloading.value) return;
    downloading.value = true;
    try {
      const res = await api.value.aasx(itemId.value);
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${itemId.value}.aasx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (e) {
      notify(t('state.errorText', { detail: (e as Error).message }), 'error');
    } finally {
      downloading.value = false;
    }
  }

  /** Kopiert die Asset-ID; ohne Zugriff auf die Zwischenablage erscheint sie als Meldung. */
  async function copyAssetId(id: string) {
    try {
      await navigator.clipboard.writeText(id);
      notify(t('common.linkCopied'));
    } catch {
      notify(id);
    }
  }

  return { downloading, downloadAasx, copyAssetId };
}
