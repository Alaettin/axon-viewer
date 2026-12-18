<script setup lang="ts">
import { computed } from 'vue';
import axonLogo from '../../assets/ds/axon-logo.svg';
import { uploadUrl } from '../../api/viewerApi';
import { usePublicConfig } from '../../composables/usePublicConfig';

/** height gilt für ein hochgeladenes Logo, axonHeight für das AXON-Logo (SVG ohne Rand, wirkt bei gleicher Höhe größer) */
const props = defineProps<{ height: number; axonHeight?: number; dark?: boolean }>();
const { config } = usePublicConfig();
const src = computed(() => {
  const b = config.value.branding;
  const file = props.dark ? (b.logoDark ?? b.logo) : b.logo;
  return file ? uploadUrl(file) : axonLogo;
});
const shownHeight = computed(() => (config.value.branding.logo ? props.height : (props.axonHeight ?? props.height)));
const alt = computed(() => (config.value.branding.logo ? 'Logo' : 'AXON Neoception'));
</script>

<template>
  <router-link to="/" class="viewer-logo" :aria-label="alt">
    <img :src="src" :alt="alt" :style="{ height: `${shownHeight}px` }" />
  </router-link>
</template>

<style scoped>
.viewer-logo {
  display: block;
  flex: 0 0 auto;
}
.viewer-logo img {
  width: auto;
  max-width: 220px;
  display: block;
  object-fit: contain;
}
</style>
