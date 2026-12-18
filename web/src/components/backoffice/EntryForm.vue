<script setup lang="ts">
/**
 * Festes Formular über einer Liste: neue Einträge erst vollständig ausfüllen, dann übernehmen.
 * Im Bearbeiten-Modus lädt die Seite einen Eintrag hinein; „Übernehmen“ ersetzt ihn.
 */
import { useI18n } from 'vue-i18n';
import AvButton from '../ds/AvButton.vue';

defineProps<{
  title: string;
  /** alle Felder gültig */
  valid: boolean;
  /** ein bestehender Eintrag wird bearbeitet */
  editing?: boolean;
  /** Grenze erreicht: Formular gesperrt, mit Begründung */
  blocked?: string | null;
  submitLabel?: string;
}>();
const emit = defineEmits<{ submit: []; cancel: [] }>();
const { t } = useI18n();
</script>

<template>
  <form class="ef" :class="{ 'is-editing': editing }" data-test="entry-form" @submit.prevent="valid && !blocked && emit('submit')">
    <h3 class="ef__title">{{ title }}</h3>
    <p v-if="blocked" class="ef__blocked">{{ blocked }}</p>
    <fieldset class="ef__fields" :disabled="!!blocked">
      <slot />
    </fieldset>
    <div class="ef__actions">
      <AvButton type="submit" size="sm" :disabled="!valid || !!blocked" data-test="entry-submit">{{ editing ? t('backoffice.form.apply') : (submitLabel ?? t('backoffice.form.add')) }}</AvButton>
      <AvButton v-if="editing" size="sm" variant="ghost" data-test="entry-cancel" @click="emit('cancel')">{{ t('common.cancel') }}</AvButton>
    </div>
  </form>
</template>

<style scoped>
.ef {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 18px;
  border-radius: 8px;
  background: #f6f7f8;
  border: 1px solid #e3e4e7;
}
.ef.is-editing {
  border-color: #00a587;
  background: #f1faf8;
}
.ef__title {
  margin: 0;
  font-size: 15px;
  font-weight: 700;
}
.ef__blocked {
  margin: 0;
  font-size: 13px;
  color: #43454f;
}
.ef__fields {
  border: none;
  margin: 0;
  padding: 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.ef__fields:disabled {
  opacity: 0.55;
}
.ef__actions {
  display: flex;
  gap: 8px;
}
</style>
