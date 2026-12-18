<script setup lang="ts">
/**
 * Speicherleiste unten rechts: erscheint mit der ersten Änderung, zählt über alle Seiten
 * und macht beim Speichern alles auf einmal live.
 */
import { ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useQueryClient } from '@tanstack/vue-query';
import AvButton from '../ds/AvButton.vue';
import { useAdminStore } from '../../di/inject';
import { notify } from '../../composables/useNotify';
import { confirmDialog } from '../../composables/useConfirm';
import { PUBLIC_CONFIG_KEY } from '../../composables/usePublicConfig';

const { t } = useI18n();
const admin = useAdminStore();
const qc = useQueryClient();
const issues = ref<string[]>([]);
// Neue Eingaben machen eine alte Fehlermeldung hinfällig
watch(admin.changes, () => (issues.value = []));

async function save() {
  const problems = await admin.save();
  if (problems) {
    issues.value = problems;
    return;
  }
  issues.value = [];
  notify(t('backoffice.save.done'));
  void qc.invalidateQueries({ queryKey: PUBLIC_CONFIG_KEY });
}

async function discard() {
  const ok = await confirmDialog({
    title: t('backoffice.save.discardTitle'),
    text: t('backoffice.save.discardText', { n: admin.changes.value }, admin.changes.value),
    confirmLabel: t('backoffice.save.discard'),
    cancelLabel: t('common.cancel'),
    danger: true,
  });
  if (ok) {
    admin.discard();
    issues.value = [];
  }
}
</script>

<template>
  <Transition name="sb">
    <section v-if="admin.changes.value > 0" class="sb" role="region" :aria-label="t('backoffice.save.region')" data-test="save-bar">
      <div class="sb__row">
        <span class="sb__count" aria-live="polite">
          <span class="sb__n" data-test="save-count">{{ admin.changes.value }}</span>
          {{ t('backoffice.save.pending', admin.changes.value) }}
        </span>
        <button type="button" class="sb__discard" :disabled="admin.saving.value" data-test="save-discard" @click="discard">{{ t('backoffice.save.discard') }}</button>
        <AvButton size="sm" :loading="admin.saving.value" data-test="save-now" @click="save">{{ admin.saving.value ? t('backoffice.save.saving') : t('backoffice.save.save') }}</AvButton>
      </div>
      <ul v-if="issues.length" class="sb__issues" role="alert" data-test="save-issues">
        <li v-for="i in issues" :key="i">{{ i }}</li>
      </ul>
    </section>
  </Transition>
</template>

<style scoped>
.sb {
  position: fixed;
  right: 24px;
  bottom: 24px;
  z-index: 50;
  max-width: min(520px, calc(100vw - 48px));
  background: #1b1d26;
  color: #ffffff;
  border-radius: 12px;
  box-shadow: 0 12px 32px rgba(27, 29, 38, 0.28);
  padding: 12px 12px 12px 18px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.sb__row {
  display: flex;
  align-items: center;
  gap: 16px;
}
.sb__count {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-size: 14px;
  font-weight: 600;
  margin-right: auto;
}
.sb__n {
  min-width: 26px;
  height: 26px;
  padding: 0 8px;
  box-sizing: border-box;
  border-radius: 999px;
  background: #f5a400;
  color: #1b1d26;
  font-size: 13px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.sb__discard {
  all: unset;
  cursor: pointer;
  font-size: 14px;
  font-weight: 600;
  color: #c9cbd2;
}
.sb__discard:hover {
  color: #ffffff;
}
.sb__discard:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 2px;
}
.sb__discard:disabled {
  opacity: 0.5;
  cursor: default;
}
.sb__issues {
  margin: 0;
  padding: 8px 12px 8px 28px;
  border-radius: 8px;
  background: rgba(201, 60, 60, 0.18);
  color: #ffd3d3;
  font-size: 13px;
}
.sb-enter-active,
.sb-leave-active {
  transition: opacity 160ms ease, transform 160ms ease;
}
.sb-enter-from,
.sb-leave-to {
  opacity: 0;
  transform: translateY(12px);
}
@media (max-width: 759px) {
  .sb {
    left: 12px;
    right: 12px;
    bottom: 12px;
    max-width: none;
  }
  .sb__row {
    gap: 12px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .sb-enter-active,
  .sb-leave-active {
    transition: opacity 1ms;
  }
  .sb-enter-from,
  .sb-leave-to {
    transform: none;
  }
}
</style>
