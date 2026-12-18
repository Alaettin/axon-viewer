<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { mdiAlertOutline } from '@mdi/js';
import { textIn } from '@axon-viewer/shared';
import { usePublicConfig } from '../composables/usePublicConfig';

/* Hinweisleiste ganz oben auf jeder Seite, auch im Backoffice; folgt der veröffentlichten Konfiguration */
const { t, locale } = useI18n();
const { config } = usePublicConfig();
const banner = computed(() => config.value.pocBanner);
const text = computed(() => textIn(banner.value.text, locale.value) || t('poc.text'));
</script>

<template>
  <div v-if="banner.enabled" class="poc" role="status" data-test="poc-banner">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiAlertOutline" /></svg>
    <span>{{ text }}</span>
  </div>
</template>

<style scoped>
/* feste Signalfarbe, unabhängig vom Kundenbranding */
.poc {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 32px;
  padding: 6px 16px;
  background: #f5a400;
  color: #1b1d26;
  font-size: 13px;
  font-weight: 700;
  line-height: 1.3;
  text-align: center;
}
.poc svg {
  flex: none;
  width: 18px;
  height: 18px;
  fill: currentColor;
}
</style>
