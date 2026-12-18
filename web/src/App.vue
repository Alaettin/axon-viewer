<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { defaultConfig } from '@axon-viewer/shared';
import { usePublicConfig } from './composables/usePublicConfig';
import { useApplyBranding } from './composables/useBranding';
import { notice } from './composables/useNotify';
import AvConfirm from './components/ds/AvConfirm.vue';
import DevPanel from './components/viewer/DevPanel.vue';
import PocBanner from './components/PocBanner.vue';

const route = useRoute();
const { config } = usePublicConfig();
const axon = defaultConfig().branding;

// Das Backoffice bleibt im AXON-Design; das Kundenbranding gilt nur im Viewer
const isBackoffice = computed(() => route.path.startsWith('/backoffice'));
useApplyBranding(computed(() => (isBackoffice.value ? axon : config.value.branding)));

/* Entwicklermodus nur im Viewer und nur, wenn das Backoffice ihn veröffentlicht hat */
const devMode = computed(() => !isBackoffice.value && config.value.developer.enabled);

const open = ref(false);
watch(notice, (n) => (open.value = !!n));
</script>

<template>
  <v-app>
    <PocBanner />
    <router-view />
    <!-- Im Backoffice oben, damit die Meldung nicht auf der Speicherleiste unten rechts liegt -->
    <v-snackbar v-model="open" :timeout="3500" :location="isBackoffice ? 'top' : 'bottom'" :color="notice?.tone === 'error' ? '#c93c3c' : '#1b1d26'">
      {{ notice?.text }}
    </v-snackbar>
    <AvConfirm />
    <DevPanel v-if="devMode" />
  </v-app>
</template>
