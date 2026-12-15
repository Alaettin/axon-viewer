<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { usePublicConfig } from '../../composables/usePublicConfig';

const { t } = useI18n();
const { config } = usePublicConfig();
</script>

<template>
  <footer v-if="config.views.poweredBy" class="vf">{{ t('common.poweredBy') }}</footer>
</template>

<style scoped>
.vf {
  padding: 24px 20px 32px;
  font-size: 13px;
  color: #43454f;
  text-align: center;
}
</style>
