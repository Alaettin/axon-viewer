import { describe, expect, it } from 'vitest';
import { answerConfirm, confirmDialog, pendingConfirm } from '../src/composables/useConfirm';

const req = { title: 'Löschen?', confirmLabel: 'Löschen', cancelLabel: 'Abbrechen' };

describe('confirmDialog', () => {
  it('liefert die Antwort und schließt die Frage', async () => {
    const p = confirmDialog(req);
    expect(pendingConfirm.value?.title).toBe('Löschen?');
    answerConfirm(true);
    await expect(p).resolves.toBe(true);
    expect(pendingConfirm.value).toBeNull();
  });

  it('beantwortet eine offene Frage mit nein, wenn eine neue kommt', async () => {
    const first = confirmDialog(req);
    const second = confirmDialog({ ...req, title: 'Zweite' });
    await expect(first).resolves.toBe(false);
    answerConfirm(false);
    await expect(second).resolves.toBe(false);
  });
});
