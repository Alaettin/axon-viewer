<script setup lang="ts">
/** /<ItemID>: zeigt die im Backoffice gewählte Standardansicht, ohne die Adresse zu ändern (QR-Codes zeigen hierher). */
import { computed, defineAsyncComponent } from 'vue';
import { usePublicConfig } from '../composables/usePublicConfig';
import { resolveView } from '../router';
import StatePanel from '../components/viewer/StatePanel.vue';

const BusinessView = defineAsyncComponent(() => import('./StandardView.vue'));
const ExpertView = defineAsyncComponent(() => import('./ExpertView.vue'));
const DppView = defineAsyncComponent(() => import('./DppView.vue'));

const { config, query } = usePublicConfig();
const view = computed(() => resolveView(null, config.value.views));
</script>

<template>
  <StatePanel v-if="query.isPending.value" kind="loading" />
  <ExpertView v-else-if="view === 'expert'" />
  <DppView v-else-if="view === 'dpp'" />
  <BusinessView v-else />
</template>
