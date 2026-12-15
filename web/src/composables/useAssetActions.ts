import { ref, type Ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { AasApi } from '../api/aasApi';
import { notify } from './useNotify';

/** Unterlagen als AASX laden und den Link teilen. */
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

  async function share(title: string) {
    const url = `${location.origin}/${encodeURIComponent(itemId.value)}`;
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      notify(t('common.linkCopied'));
    } catch {
      notify(url);
    }
  }

  return { downloading, downloadAasx, share };
}
