import { shallowRef } from 'vue';

export interface ConfirmRequest {
  title: string;
  text?: string;
  confirmLabel: string;
  cancelLabel: string;
  /** rote Bestätigung für Löschen und Ähnliches */
  danger?: boolean;
}

interface Pending extends ConfirmRequest {
  resolve: (ok: boolean) => void;
}

/** Offene Rückfrage; angezeigt von AvConfirm in App.vue. Ersetzt window.confirm. */
export const pendingConfirm = shallowRef<Pending | null>(null);

/** Fragt in der App nach; true bei Bestätigung. Eine neue Frage beantwortet eine offene mit „nein“. */
export function confirmDialog(req: ConfirmRequest): Promise<boolean> {
  pendingConfirm.value?.resolve(false);
  return new Promise((resolve) => {
    pendingConfirm.value = { ...req, resolve };
  });
}

/** Schließt die offene Frage mit der Antwort. */
export function answerConfirm(ok: boolean) {
  const p = pendingConfirm.value;
  if (!p) return;
  pendingConfirm.value = null;
  p.resolve(ok);
}
