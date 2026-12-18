<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import axonLogo from '../../assets/ds/axon-logo.svg';

/** „Powered by“ mit dem AXON-Logo aus der Kopfleiste, unabhängig vom Kundenlogo. */
withDefaults(defineProps<{ height?: number; onDark?: boolean }>(), { height: 24, onDark: false });
const { t } = useI18n();
</script>

<template>
  <span class="powered" :class="{ 'on-dark': onDark }" data-test="powered-by-axon">
    <span>{{ t('common.poweredByPrefix') }}</span>
    <img :src="axonLogo" alt="AXON Neoception" :style="{ height: `${height}px` }" />
  </span>
</template>

<style scoped>
.powered {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.powered img {
  width: auto;
  display: block;
}
/* Schwarze Teile des Logos gingen auf dunklem Grund unter: dort einfarbig weiß */
.on-dark img {
  filter: brightness(0) invert(1);
}
</style>
