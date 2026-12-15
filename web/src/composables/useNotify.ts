import { ref } from 'vue';

/** Eine Meldung zur Zeit, angezeigt von der Snackbar in App.vue. */
export const notice = ref<{ text: string; tone: 'info' | 'error'; id: number } | null>(null);

let counter = 0;
export function notify(text: string, tone: 'info' | 'error' = 'info') {
  notice.value = { text, tone, id: ++counter };
}
