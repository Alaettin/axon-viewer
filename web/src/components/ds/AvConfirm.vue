<script setup lang="ts">
/** Rückfrage im Stil des Design Systems, statt des Browserfensters von window.confirm. */
import { computed, nextTick, ref, watch } from 'vue';
import AvButton from './AvButton.vue';
import { answerConfirm, pendingConfirm } from '../../composables/useConfirm';

const open = computed({
  get: () => !!pendingConfirm.value,
  set: (v) => {
    if (!v) answerConfirm(false);
  },
});
const req = computed(() => pendingConfirm.value);
const card = ref<HTMLElement | null>(null);

// Fokus auf „Abbrechen“, damit Enter nichts versehentlich löscht
watch(open, async (o) => {
  if (!o) return;
  await nextTick();
  card.value?.querySelector<HTMLElement>('[data-confirm="cancel"]')?.focus();
});
</script>

<template>
  <v-dialog v-model="open" max-width="440" :scrim="'rgba(27, 29, 38, 0.55)'">
    <div v-if="req" ref="card" class="avc" role="alertdialog" aria-modal="true" aria-labelledby="avc-title" :aria-describedby="req.text ? 'avc-text' : undefined" data-test="confirm">
      <h2 id="avc-title" class="avc__title">{{ req.title }}</h2>
      <p v-if="req.text" id="avc-text" class="avc__text">{{ req.text }}</p>
      <div class="avc__actions">
        <AvButton variant="outline" data-confirm="cancel" @click="answerConfirm(false)">{{ req.cancelLabel }}</AvButton>
        <AvButton :class="{ 'avc__danger': req.danger }" data-confirm="ok" @click="answerConfirm(true)">{{ req.confirmLabel }}</AvButton>
      </div>
    </div>
  </v-dialog>
</template>

<style>
.avc {
  background: #ffffff;
  color: #1b1d26;
  padding: 28px 28px 24px;
  box-shadow: 0 24px 64px rgba(27, 29, 38, 0.24);
  border-top: 3px solid #00a587;
  display: flex;
  flex-direction: column;
  gap: 12px;
  font-family: var(--av-font, 'Raleway', sans-serif);
}
.avc:has(.avc__danger) {
  border-top-color: #c93c3c;
}
.avc__title {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  line-height: 1.3;
}
.avc__text {
  margin: 0;
  font-size: 15px;
  color: #43454f;
}
.avc__actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 12px;
}
.av-btn.avc__danger {
  background: #c93c3c !important;
  border-color: #c93c3c !important;
  color: #ffffff !important;
}
.av-btn.avc__danger:hover {
  background: #a82f2f !important;
  border-color: #a82f2f !important;
}
</style>
