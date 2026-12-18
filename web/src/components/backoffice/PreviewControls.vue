<script setup lang="ts">
/** Über jeder Vorschau: Gerät wählen, dazu der Hinweis auf die Beispieldaten. */
import { useI18n } from 'vue-i18n';

const device = defineModel<'desktop' | 'mobile'>('device', { required: true });
const { t } = useI18n();
</script>

<template>
  <div class="pc">
    <p class="pc__note" data-test="preview-note">{{ t('backoffice.preview.example') }}</p>
    <div role="group" :aria-label="t('backoffice.preview.device')" class="seg-group pc__seg">
      <button type="button" class="seg" :class="{ 'is-active': device === 'desktop' }" :aria-pressed="device === 'desktop'" @click="device = 'desktop'">{{ t('backoffice.preview.desktop') }}</button>
      <button type="button" class="seg" :class="{ 'is-active': device === 'mobile' }" :aria-pressed="device === 'mobile'" @click="device = 'mobile'">{{ t('backoffice.preview.mobile') }}</button>
    </div>
  </div>
</template>

<style scoped>
.pc {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 16px;
}
.pc__seg .seg {
  height: 32px;
  padding: 0 12px;
  font-size: 13px;
}
.pc__note {
  margin: 0;
  font-size: 13px;
  color: #43454f;
}
</style>
