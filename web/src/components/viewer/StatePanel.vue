<script setup lang="ts">
/** Ganzseitige Zustände: lädt, nicht eingerichtet, nicht gefunden, Fehler. */
import { useI18n } from 'vue-i18n';
import AvButton from '../ds/AvButton.vue';

defineProps<{
  kind: 'loading' | 'not-configured' | 'not-found' | 'error';
  itemId?: string;
  detail?: string;
}>();
const emit = defineEmits<{ retry: [] }>();
const { t } = useI18n();
</script>

<template>
  <main class="sp" :aria-busy="kind === 'loading'">
    <div class="sp__inner">
      <template v-if="kind === 'loading'">
        <span class="eyebrow">{{ t('common.loading') }}</span>
        <p class="sp__text">{{ t('state.loadingAsset') }}</p>
        <v-progress-linear indeterminate color="primary" height="3" class="sp__bar" />
      </template>
      <template v-else-if="kind === 'not-configured'">
        <h1 class="sp__title">{{ t('state.notConfiguredTitle') }}</h1>
        <p class="sp__text">{{ t('state.notConfiguredText') }}</p>
        <div><AvButton to="/backoffice/aas-server">{{ t('state.toBackoffice') }}</AvButton></div>
      </template>
      <template v-else-if="kind === 'not-found'">
        <span class="eyebrow">404</span>
        <h1 class="sp__title">{{ t('state.notFoundTitle', { itemId }) }}</h1>
        <p class="sp__text">{{ t('state.notFoundText') }}</p>
        <div><AvButton to="/" data-test="new-search">{{ t('state.newSearch') }}</AvButton></div>
      </template>
      <template v-else>
        <h1 class="sp__title">{{ t('state.errorTitle') }}</h1>
        <p class="sp__text">{{ t('state.errorText', { detail }) }}</p>
        <div><AvButton @click="emit('retry')">{{ t('common.retry') }}</AvButton></div>
      </template>
    </div>
  </main>
</template>

<style scoped>
.sp {
  /* füllt kurze Seiten, damit die Fußzeile unten steht */
  flex: 1 0 auto;
  background: #ffffff;
}
.sp__inner {
  max-width: 1440px;
  margin: 0 auto;
  padding: 72px 32px 80px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.sp__title {
  font-size: 40px;
  line-height: 1.15;
  letter-spacing: -0.02em;
  font-weight: var(--av-heading-weight);
  max-width: 820px;
}
.sp__text {
  margin: 0;
  font-size: 18px;
  color: #43454f;
  max-width: 680px;
  word-break: break-word;
}
.sp__bar {
  max-width: 420px;
}
@media (max-width: 759px) {
  .sp__inner {
    padding: 32px 20px 40px;
  }
  .sp__title {
    font-size: 28px;
  }
  .sp__text {
    font-size: 16px;
  }
}
</style>
