<script setup lang="ts">
/** Kopf jeder Backoffice-Seite mit Status Entwurf/Veröffentlicht und dem Knopf zum Veröffentlichen. */
import { useI18n } from 'vue-i18n';
import { useQueryClient } from '@tanstack/vue-query';
import AvBadge from '../ds/AvBadge.vue';
import AvButton from '../ds/AvButton.vue';
import { useAdminStore } from '../../di/inject';
import { notify } from '../../composables/useNotify';
import { PUBLIC_CONFIG_KEY } from '../../composables/usePublicConfig';

defineProps<{ eyebrow: string; title: string; sub?: string }>();
const { t, d } = useI18n();
const admin = useAdminStore();

const qc = useQueryClient();

async function publish() {
  const issues = await admin.publish();
  if (issues) notify(`${t('backoffice.publishFailed')}: ${issues.join(' · ')}`, 'error');
  else {
    notify(t('backoffice.publishOk'));
    // Hinweisleiste und Viewer im selben Tab zeigen sofort den neuen Stand
    void qc.invalidateQueries({ queryKey: PUBLIC_CONFIG_KEY });
  }
}
</script>

<template>
  <div class="bh">
    <div class="bh__text">
      <span class="eyebrow">{{ eyebrow }}</span>
      <h1 class="bh__title">{{ title }}</h1>
      <span v-if="sub || $slots.sub" class="bh__sub"><slot name="sub">{{ sub }}</slot></span>
    </div>
    <div class="bh__actions">
      <span class="bh__state">
        <template v-if="admin.saving.value">{{ t('backoffice.saving') }}</template>
        <template v-else-if="admin.doc.value?.publishedAt">{{ t('backoffice.publishedAt', { date: d(new Date(admin.doc.value.publishedAt), 'short') }) }}</template>
        <template v-else>{{ t('backoffice.neverPublished') }}</template>
      </span>
      <AvBadge :tone="admin.unpublished.value ? 'warning' : 'success'" dot>{{ admin.unpublished.value ? t('backoffice.draft') : t('backoffice.published') }}</AvBadge>
      <slot name="actions" />
      <AvButton :loading="admin.publishing.value" :disabled="!admin.unpublished.value" @click="publish">{{ admin.publishing.value ? t('backoffice.publishing') : t('backoffice.publish') }}</AvButton>
    </div>
  </div>
</template>

<style scoped>
.bh {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: flex-end;
  justify-content: space-between;
}
.bh__text {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.bh__title {
  font-size: 36px;
  line-height: 1.15;
  letter-spacing: -0.02em;
  font-weight: 700;
}
.bh__sub {
  font-size: 15px;
  color: #43454f;
}
.bh__actions {
  display: flex;
  gap: 10px;
  align-items: center;
  flex-wrap: wrap;
}
.bh__state {
  font-size: 13px;
  color: #43454f;
}
</style>
